import { expect, mock, test } from 'bun:test';
import { systemLogBuffer, SystemLogBuffer } from '../../../core/logger/system-log-buffer';
import { getSettingDefinition } from './settings.registry';
import { SettingsService } from './settings.service';

test('shrinking the log buffer keeps newest entries, expanding keeps history', () => {
  const buffer = new SystemLogBuffer(3);
  for (const msg of ['one', 'two', 'three']) buffer.write(JSON.stringify({ msg }));
  buffer.resize(2);
  expect(buffer.capacity).toBe(2);
  expect(buffer.list({ limit: 10 }).map((entry) => entry.message)).toEqual(['three', 'two']);
  buffer.resize(4);
  buffer.write('{"msg":"four"}');
  expect(buffer.size()).toBe(3);
});

test('password policy enforces the advertised range and rejects fractions', () => {
  const schema = getSettingDefinition('security.minPasswordLength')!.schema;
  for (const value of [8, 13, 64]) expect(schema.parse(value)).toBe(value);
  for (const value of [7, 8.5, 65]) expect(schema.safeParse(value).success).toBe(false);
});

test('false remains a boolean through setting validation', () => {
  const schema = getSettingDefinition('operations.autoCleanupScheduleEnabled')!.schema;
  expect(schema.parse(false)).toBe(false);
  expect(schema.safeParse('false').success).toBe(false);
});

test('log pagination keeps the filtered boundary when new entries arrive', () => {
  const buffer = new SystemLogBuffer(8);
  for (const msg of ['match1', 'other', 'match2', 'match3']) buffer.write(JSON.stringify({ msg }));
  const first = buffer.list({ limit: 2, search: 'match' });
  buffer.write('{"msg":"match4"}');
  const older = buffer.list({ limit: 2, search: 'match', before: first.at(-1)?.id });
  expect(first.map((item) => item.message)).toEqual(['match3', 'match2']);
  expect(older.map((item) => item.message)).toEqual(['match1']);
});

const actor = {
  id: 'admin',
  name: 'Admin',
  email: 'admin@example.org',
  createdAt: new Date(),
  sessionId: 'session',
};

function settingsFixture() {
  const values = new Map<string, unknown>();
  const systemSetting = {
    findMany: async () => Array.from(values, ([key, value]) => ({ key, value })),
    upsert: async ({ create }: { create: { key: string; value: unknown } }) => {
      values.set(create.key, create.value);
    },
  };
  const db = {
    systemSetting,
    $transaction: async (run: (tx: { systemSetting: typeof systemSetting }) => Promise<unknown>) =>
      run({ systemSetting }),
  };
  const assertPermissions = mock(async () => {});
  const record = mock(async () => {});
  const deps = [
    { db },
    { record },
    { setContext() {}, warn() {} },
    { assertPermissions },
  ] as unknown as ConstructorParameters<typeof SettingsService>;
  return { service: new SettingsService(...deps), values, assertPermissions, record };
}

test('saved settings apply to the password policy and running log buffer', async () => {
  const { service } = settingsFixture();
  const previous = systemLogBuffer.capacity;
  try {
    await service.update(actor, {
      'security.minPasswordLength': 14,
      'operations.systemLogRetentionLines': 2200,
    });
    expect(await service.minimumPasswordLength()).toBe(14);
    expect(systemLogBuffer.capacity).toBe(2200);
  } finally {
    systemLogBuffer.resize(previous);
  }
});

test('a failed audit prevents resizing the running buffer', async () => {
  const { service, record } = settingsFixture();
  const previous = systemLogBuffer.capacity;
  record.mockRejectedValueOnce(new Error('audit failed'));
  await expect(
    service.update(actor, { 'operations.systemLogRetentionLines': 2400 }),
  ).rejects.toThrow('audit failed');
  expect(systemLogBuffer.capacity).toBe(previous);
});

test('legacy cleanup intent is ignored until explicit opt-in with job permission', async () => {
  const { service, values, assertPermissions } = settingsFixture();
  const key = 'operations.autoCleanupScheduleEnabled';
  values.set(key, true);
  expect((await service.getValues())[key]).toBe(false);
  await service.update(actor, { [key]: true });
  expect(assertPermissions).toHaveBeenCalledWith(actor.id, ['job:manage']);
  expect(values.get('operations.scheduledCleanupOptIn')).toBe(true);
  expect((await service.getValues())[key]).toBe(true);
});

test('denying job management prevents changes to audit retention', async () => {
  const { service, values, assertPermissions } = settingsFixture();
  assertPermissions.mockRejectedValueOnce(new Error('denied'));
  await expect(service.update(actor, { 'security.auditRetentionDays': 30 })).rejects.toThrow(
    'denied',
  );
  expect(values.size).toBe(0);
});
