import { describe, expect, test } from 'bun:test';
import { redactSensitive, toAuditJson } from './audit.sanitizer';

describe('audit sanitizer', () => {
  test('redacts sensitive keys at any depth', () => {
    const input = {
      name: 'Portainer',
      password: 'plain-text-password',
      nested: {
        accessToken: 'secret-token',
        apiKey: 'secret-api-key',
        safe: 'visible',
      },
    };
    expect(redactSensitive(input)).toEqual({
      name: 'Portainer',
      password: '[REDACTED]',
      nested: {
        accessToken: '[REDACTED]',
        apiKey: '[REDACTED]',
        safe: 'visible',
      },
    });
  });

  test('converts dates and drops undefined when normalizing JSON', () => {
    const result = toAuditJson({
      createdAt: new Date('2026-12-16T00:00:00.000Z'),
      value: undefined,
    });
    expect(result).toEqual({ createdAt: '2026-12-16T00:00:00.000Z' });
  });
});
