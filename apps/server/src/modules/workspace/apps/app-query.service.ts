import { serializeCatalogApp, serializeApp } from './app.serializer';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@workspace/database';
import { getPagination } from '../../../common/dto/pagination.dto';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { PrismaService } from '../../../core/database/prisma.service';
import type { AppQueryDto } from './dto/apps.dto';
import { appInclude, appNotFound, getAppAccess, resolveAppAccess } from './app.shared';
import type { CatalogApp } from '@workspace/contracts';

@Injectable()
export class AppQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
  ) {}
  private async visibility(userId: string) {
    const effective = await this.authorization.getEffectivePermissions(userId);
    const manageAll = effective.has('app:manage-all');
    const groupIds = await this.authorization.getUserGroupIds(userId);
    const where: Prisma.AppWhereInput = {};
    if (!manageAll) {
      where.OR = [
        { createdById: userId },
        { groupAccess: { some: { groupId: { in: groupIds } } } },
      ];
    }
    return { where, manageAll, groupIds };
  }

  async catalog(userId: string): Promise<{ items: CatalogApp[] }> {
    const { where } = await this.visibility(userId);
    const rows = await this.prisma.db.app.findMany({
      where,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        url: true,
        icon: true,
        iconId: true,
        category: { select: { id: true, name: true, color: true } },
        favorites: { where: { userId }, select: { userId: true }, take: 1 },
      },
    });
    return { items: rows.map(serializeCatalogApp) };
  }

  async list(userId: string, query: AppQueryDto) {
    const { where, manageAll, groupIds } = await this.visibility(userId);
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.search) {
      where.AND = [
        {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { slug: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
            { url: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }
    if (query.favorite === true) where.favorites = { some: { userId } };
    if (query.favorite === false) where.favorites = { none: { userId } };

    const [apps, total] = await Promise.all([
      this.prisma.db.app.findMany({
        where,
        include: appInclude(userId),
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.app.count({ where }),
    ]);
    const memberships = new Set(groupIds);
    const items = apps.map((app) =>
      serializeApp(app, resolveAppAccess(userId, manageAll, memberships, app)),
    );
    return { items, pagination: getPagination(query.page, query.pageSize, total) };
  }

  async findAccessible(userId: string, id: string) {
    const app = await this.prisma.db.app.findUnique({
      where: { id },
      include: appInclude(userId),
    });
    if (!app) throw appNotFound();
    const access = await getAppAccess(this.authorization, userId, app);
    if (!access.canView) throw appNotFound();
    return { app, access };
  }

  async findOne(userId: string, id: string) {
    const { app, access } = await this.findAccessible(userId, id);
    return serializeApp(app, access);
  }
}
