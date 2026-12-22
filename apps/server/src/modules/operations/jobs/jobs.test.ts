import { expect, test } from 'bun:test';
import { JobsService, auditCutoff } from './jobs.service';
import { getSettingDefinition } from '../settings/settings.registry';

test('audit retention uses exact elapsed days and rejects unsafe values', () => {
  const now = new Date('2026-04-01T04:00:00Z');
  expect(auditCutoff(now, 90).toISOString()).toBe('2026-01-01T04:00:00.000Z');
  for (const invalid of [0, 6, 7.5, 3651, NaN]) expect(() => auditCutoff(now, invalid)).toThrow();
});

test('cleanup is opt-in and each daily job claims a stable, distinct key', async () => {
  let enabled = getSettingDefinition('operations.autoCleanupScheduleEnabled')?.defaultValue;
  expect(enabled).toBe(false);
  const claims: string[] = [];
  const prisma = {
    db: {
      jobExecution: {
        createMany: async ({
          data,
          skipDuplicates,
        }: {
          data: { id: string }[];
          skipDuplicates: boolean;
        }) => {
          expect(skipDuplicates).toBe(true);
          claims.push(data[0]!.id);
          return { count: 0 };
        },
      },
    },
  };
  const deps = [
    prisma,
    {},
    { getValues: async () => ({ 'operations.autoCleanupScheduleEnabled': enabled }) },
  ] as unknown as ConstructorParameters<typeof JobsService>;
  const service = new JobsService(...deps);
  await service.scheduledCleanup();
  expect(claims).toHaveLength(0);
  enabled = true;
  await service.scheduledCleanup();
  await service.scheduledCleanup();
  expect(new Set(claims).size).toBe(3);
  expect(claims.slice(0, 3)).toEqual(claims.slice(3));
});
