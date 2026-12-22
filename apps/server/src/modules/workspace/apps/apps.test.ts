import { expect, mock, test } from 'bun:test';
import { NotFoundException } from '@nestjs/common';
import { resolveAppAccess } from './app.shared';
import { AppsService } from './apps.service';

const shared = {
  id: 'shared',
  createdById: 'owner',
  createdBy: { name: 'Owner' },
  favorites: [],
  groupAccess: [
    { groupId: 'other', level: 'MANAGE' },
    { groupId: 'writers', level: 'EDIT' },
    { groupId: 'readers', level: 'VIEW' },
  ],
} as const;

test('only matching groups contribute to the highest application access level', () => {
  const access = (...ids: string[]) => resolveAppAccess('member', false, new Set(ids), shared);
  expect(access()).toEqual({ level: 'NONE', canView: false, canEdit: false, canManage: false });
  expect(access('readers')).toEqual({
    level: 'VIEW',
    canView: true,
    canEdit: false,
    canManage: false,
  });
  expect(access('writers', 'readers')).toEqual({
    level: 'EDIT',
    canView: true,
    canEdit: true,
    canManage: false,
  });
  expect(access('other', 'writers').canManage).toBe(true);
});

function fixture(groups: string[], manageAll = false) {
  const authorization = {
    getEffectivePermissions: mock(async () => new Set(manageAll ? ['app:manage-all'] : [])),
    getUserGroupIds: mock(async () => groups),
  };
  const rows = [shared, { ...shared, id: 'mine', createdById: 'member', groupAccess: [] }];
  const app = {
    findMany: mock(async () => rows),
    count: mock(async () => rows.length),
    findUnique: mock(async () => shared),
  };
  const deps = [{ db: { app } }, authorization, {}, {}] as unknown as ConstructorParameters<
    typeof AppsService
  >;
  return { service: new AppsService(...deps), authorization, app };
}

test('list and count use the same visibility filter and load permissions and groups once per page', async () => {
  const { service, authorization, app } = fixture(['readers']);
  const { items } = await service.list('member', { page: 1, pageSize: 12, favorite: true });
  const where = {
    OR: [{ createdById: 'member' }, { groupAccess: { some: { groupId: { in: ['readers'] } } } }],
    favorites: { some: { userId: 'member' } },
  };
  expect(app.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }));
  expect(app.count).toHaveBeenCalledWith({ where });
  expect(authorization.getEffectivePermissions).toHaveBeenCalledTimes(1);
  expect(authorization.getUserGroupIds).toHaveBeenCalledTimes(1);
  expect(items.map(({ canEdit, canManage }) => [canEdit, canManage])).toEqual([
    [false, false],
    [true, true],
  ]);
});

test('manage-all sees and manages applications without a group grant', async () => {
  const { service, app } = fixture([], true);
  const { items } = await service.list('member', { page: 1, pageSize: 12 });
  expect(app.count).toHaveBeenCalledWith({ where: {} });
  expect(items[0]?.canManage).toBe(true);
  expect((await service.findOne('member', shared.id)).canManage).toBe(true);
});

test('application detail hides inaccessible records', async () => {
  await expect(fixture([]).service.findOne('member', shared.id)).rejects.toBeInstanceOf(
    NotFoundException,
  );
});
