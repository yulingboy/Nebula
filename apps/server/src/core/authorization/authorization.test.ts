import { expect, mock, test } from 'bun:test';
import { AuthorizationService } from './authorization.service';

function fixture() {
  const user = { permissionVersion: 1, disabledAt: null as Date | null };
  const get = mock(async (key: string) => (key === 'member:1' ? '["app:list"]' : null));
  const findMany = mock(async () => [
    { systemKey: 'guests', permissions: [{ permission: 'app:manage-all' }] },
    { systemKey: 'members', permissions: [{ permission: 'app:list' }] },
    { systemKey: null, permissions: [{ permission: 'app:list' }, { permission: 'app:create' }] },
  ]);
  const deps = [
    { db: { user: { findUnique: async () => user }, group: { findMany } } },
    {
      key: (_prefix: string, id: string, version: number) => [id, version].join(':'),
      client: { get, set: async () => 'OK' },
    },
    { get: () => 300 },
    { setContext() {}, warn() {} },
  ] as unknown as ConstructorParameters<typeof AuthorizationService>;
  return { service: new AuthorizationService(...deps), user, get, findMany };
}

test('permission version changes bypass old grants and exclude guest permissions', async () => {
  const { service, user, findMany } = fixture();
  expect(await service.getEffectivePermissions('member')).toEqual(new Set(['app:list']));
  expect(findMany).not.toHaveBeenCalled();
  user.permissionVersion++;
  expect(await service.getEffectivePermissions('member')).toEqual(
    new Set(['app:list', 'app:create']),
  );
  expect(findMany).toHaveBeenCalledTimes(1);
});

test('disabled users cannot reuse a cached permission', async () => {
  const { service, user, get } = fixture();
  user.disabledAt = new Date();
  expect(await service.hasPermission('member', 'app:list')).toBe(false);
  expect(get).not.toHaveBeenCalled();
});

test('permissions fall back to group membership when Redis is unavailable', async () => {
  const { service, get } = fixture();
  get.mockRejectedValueOnce(new Error('Redis unavailable'));
  expect(await service.hasPermission('member', 'app:create')).toBe(true);
});
