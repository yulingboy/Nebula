import { expect, test } from 'bun:test';
import { SystemLogBuffer } from '../../../core/logger/system-log-buffer';
import { getSettingDefinition } from './settings.registry';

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
