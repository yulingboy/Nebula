import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service';
import { RedisService } from '../redis/redis.service';
import { PinoLogger } from 'nestjs-pino';
import { ALL_PERMISSION_IDS, type PermissionId } from '@workspace/permissions';
import type { Prisma } from '@workspace/database';

@Injectable()
export class AuthorizationService {
  private readonly permissionCacheTtl: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(AuthorizationService.name);
    this.permissionCacheTtl = config.get<number>('PERMISSION_CACHE_TTL', 300);
  }

  /**
   * 返回合并后的有效权限。缓存键包含权威 permissionVersion，授权变更时
   * 在 PostgreSQL 事务内递增版本即可立即绕过旧缓存；缓存故障时回源数据库。
   */
  async getEffectivePermissions(userId: string): Promise<Set<PermissionId>> {
    const user = await this.prisma.db.user.findUnique({
      where: { id: userId },
      select: { permissionVersion: true, disabledAt: true },
    });
    if (!user || user.disabledAt) return new Set();

    const cacheKey = this.redis.key('permission:user', userId, user.permissionVersion);
    try {
      const cached = await this.redis.client.get(cacheKey);
      if (cached) {
        const parsed: unknown = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter((value): value is string => typeof value === 'string'));
        }
      }
    } catch (error) {
      this.logger.warn({ err: error }, '权限缓存读取失败，回源 PostgreSQL');
    }

    const permissions = await this.readPermissions(this.prisma.db, userId);

    try {
      await this.redis.client.set(
        cacheKey,
        JSON.stringify(permissions),
        'EX',
        this.permissionCacheTtl,
      );
    } catch (error) {
      this.logger.warn({ err: error }, '权限缓存写入失败');
    }
    return new Set(permissions);
  }

  // 授权写入只读取同一事务内的当前状态，不发布尚未提交的缓存。
  async getGrantablePermissions(tx: Prisma.TransactionClient, userId: string) {
    const actor = await tx.user.findUnique({ where: { id: userId }, select: { disabledAt: true } });
    return new Set(actor && !actor.disabledAt ? await this.readPermissions(tx, userId) : []);
  }

  private async readPermissions(tx: Prisma.TransactionClient, userId: string) {
    const memberships = await tx.group.findMany({
      where: { members: { some: { userId } } },
      select: { systemKey: true, permissions: { select: { permission: true } } },
    });
    return [
      ...new Set(
        memberships
          .filter((group) => group.systemKey !== 'guests')
          .flatMap((group) => group.permissions.map((item) => item.permission)),
      ),
    ];
  }

  async getEffectivePermissionList(userId: string): Promise<PermissionId[]> {
    const effective = await this.getEffectivePermissions(userId);
    return this.sortPermissions(effective);
  }

  async hasPermission(userId: string, permission: PermissionId): Promise<boolean> {
    return (await this.getEffectivePermissions(userId)).has(permission);
  }

  async assertPermissions(userId: string, required: readonly PermissionId[]): Promise<void> {
    const effective = await this.getEffectivePermissions(userId);
    const missing = required.filter((permission) => !effective.has(permission));
    if (missing.length > 0) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: `缺少权限：${missing.join(', ')}`,
        missingPermissions: missing,
      });
    }
  }

  async getUserGroupIds(userId: string): Promise<string[]> {
    const memberships = await this.prisma.db.groupMember.findMany({
      where: { userId },
      select: { groupId: true, group: { select: { systemKey: true } } },
    });
    return memberships
      .filter((membership) => membership.group.systemKey !== 'guests')
      .map((membership) => membership.groupId);
  }

  async getUserContext(userId: string) {
    const [permissions, memberships] = await Promise.all([
      this.getEffectivePermissions(userId),
      this.prisma.db.groupMember.findMany({
        where: { userId },
        include: {
          group: { select: { id: true, name: true, systemKey: true, color: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    return {
      permissions: this.sortPermissions(permissions),
      groups: memberships.map((membership) => membership.group),
    };
  }

  /** 系统权限保持目录顺序，应用自定义权限点按字典序追加。 */
  private sortPermissions(values: Iterable<string>): PermissionId[] {
    const order = new Map<string, number>(
      ALL_PERMISSION_IDS.map((permission, index) => [permission, index]),
    );
    return [...new Set(values)].sort((a, b) => {
      const aIndex = order.get(a);
      const bIndex = order.get(b);
      if (aIndex !== undefined || bIndex !== undefined) {
        return (aIndex ?? Number.MAX_SAFE_INTEGER) - (bIndex ?? Number.MAX_SAFE_INTEGER);
      }
      return a.localeCompare(b);
    });
  }

  async bumpPermissionVersions(
    tx: Prisma.TransactionClient,
    userIds: readonly string[],
  ): Promise<void> {
    const uniqueIds = [...new Set(userIds)];
    if (uniqueIds.length === 0) return;
    await tx.user.updateMany({
      where: { id: { in: uniqueIds } },
      data: { permissionVersion: { increment: 1 } },
    });
  }

  /** 使用 PostgreSQL 事务级 advisory lock 串行化授权变更、受影响成员快照和最后管理员检查。 */
  async lockAccessChanges(tx: Prisma.TransactionClient): Promise<void> {
    // 返回 boolean 以避开 Prisma driver adapter 对 PostgreSQL void 列的
    // 反序列化限制；advisory lock 本身仍会阻塞并在事务结束时释放。
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(730001) IS NULL AS locked`;
  }

  async assertAdministratorRemains(tx: Prisma.TransactionClient): Promise<void> {
    const activeAdministrators = await tx.user.count({
      where: {
        disabledAt: null,
        groupMemberships: { some: { group: { systemKey: 'administrators' } } },
      },
    });
    if (activeAdministrators < 1) {
      throw new ConflictException({
        statusCode: 409,
        code: 'LAST_ADMINISTRATOR',
        message: '必须保留至少一名已启用的管理员',
      });
    }
  }
}
