import { requireAppAccess } from './app.policy';
import type { AuthorizationService } from '../../../core/authorization/authorization.service';
import { AppFavoriteService } from './app-favorite.service';
import { AppHealthService } from './app-health.service';
import type { PrismaService } from '../../../core/database/prisma.service';
import type { SettingsService } from '../../operations/settings/settings.service';
import { expect, mock, test } from 'bun:test';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { resolveAppAccess } from './app.shared';
import { AppQueryService } from './app-query.service';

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
  const deps = [{ db: { app } }, authorization] as unknown as ConstructorParameters<
    typeof AppQueryService
  >;
  return { service: new AppQueryService(...deps), authorization, app };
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

test('favorites and health checks use the same visibility check as detail', async () => {
  const { service } = fixture([]);
  const favorite = new AppFavoriteService({} as PrismaService, service);
  const health = new AppHealthService({} as SettingsService, service);
  await expect(favorite.setFavorite('member', shared.id, true)).rejects.toBeInstanceOf(
    NotFoundException,
  );
  await expect(health.checkHealth('member', shared.id)).rejects.toBeInstanceOf(NotFoundException);
});

test('edit grants permit updates but management requires a stronger grant', async () => {
  const { authorization } = fixture(['writers']);
  const auth = authorization as unknown as AuthorizationService;
  await requireAppAccess(auth, 'member', shared, 'EDIT');
  await expect(requireAppAccess(auth, 'member', shared, 'MANAGE')).rejects.toBeInstanceOf(
    ForbiddenException,
  );
  await requireAppAccess(auth, 'owner', shared, 'MANAGE');
});

test('the write policy hides applications that the user cannot view', async () => {
  const { authorization } = fixture([]);
  await expect(
    requireAppAccess(authorization as unknown as AuthorizationService, 'member', shared, 'EDIT'),
  ).rejects.toBeInstanceOf(NotFoundException);
});
