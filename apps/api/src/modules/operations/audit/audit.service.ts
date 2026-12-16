import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import type { Paginated } from '@workspace/contracts';
import { PrismaService } from '../../../core/database/prisma.service';
import { RequestContextService } from '../../../core/context/request-context.service';
import { getPagination } from '../../../common/dto/pagination.dto';
import { redactSensitive, toAuditJson } from './audit.sanitizer';
import type { AuditQueryDto } from './dto/audit-query.dto';

export interface AuditRecordInput {
  actorId?: string | null;
  actorName?: string | null;
  actorType?: 'USER' | 'SYSTEM' | 'ANONYMOUS';
  action: string;
  resourceType: string;
  resourceId?: string | null;
  resourceName?: string | null;
  status?: 'SUCCESS' | 'FAILURE' | 'DENIED';
  description?: string | null;
  before?: unknown;
  after?: unknown;
  metadata?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

export type AuditActor = { id: string; name: string };

@Injectable()
export class AuditService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: RequestContextService,
  ) {}

  /** 传入事务客户端时，成功审计与业务变更在同一 PostgreSQL 事务中提交。 */
  async record(input: AuditRecordInput, tx: Prisma.TransactionClient | null = null): Promise<void> {
    const db = tx ?? this.prisma.db;
    let actorName = input.actorName ?? null;
    if (actorName === null && input.actorId) {
      const actor = await db.user.findUnique({
        where: { id: input.actorId },
        select: { name: true },
      });
      actorName = actor?.name ?? null;
    }

    const before = toAuditJson(input.before);
    const after = toAuditJson(input.after);
    const metadata = toAuditJson(input.metadata);
    await db.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorName,
        actorType: input.actorType ?? (input.actorId ? 'USER' : 'SYSTEM'),
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId ?? null,
        resourceName: input.resourceName ?? null,
        status: input.status ?? 'SUCCESS',
        description: input.description ?? null,
        ...(before === undefined ? {} : { before: before as Prisma.InputJsonValue }),
        ...(after === undefined ? {} : { after: after as Prisma.InputJsonValue }),
        ...(metadata === undefined ? {} : { metadata: metadata as Prisma.InputJsonValue }),
        ipAddress: input.ipAddress ?? this.context.ipAddress ?? null,
        userAgent: input.userAgent ?? this.context.userAgent ?? null,
        requestId: input.requestId ?? this.context.requestId ?? null,
      },
    });
  }

  /** 失败审计独立写入，不影响已经回滚的业务事务。 */
  async recordFailure(input: Omit<AuditRecordInput, 'status'>): Promise<void> {
    try {
      await this.record({ ...input, status: 'FAILURE' });
    } catch (error) {
      // 运行日志会由上层记录；这里防止审计失败二次覆盖业务异常。
      console.error('审计失败记录写入异常', error);
    }
  }

  private buildWhere(query: AuditQueryDto): Prisma.AuditLogWhereInput {
    const where: Prisma.AuditLogWhereInput = {};
    if (query.action) where.action = { contains: query.action, mode: 'insensitive' };
    if (query.resourceType) where.resourceType = query.resourceType;
    if (query.status) where.status = query.status;
    if (query.actorId) where.actorId = query.actorId;
    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      };
    }
    if (query.search) {
      where.OR = [
        { action: { contains: query.search, mode: 'insensitive' } },
        { actorName: { contains: query.search, mode: 'insensitive' } },
        { resourceName: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
        { requestId: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  async list(query: AuditQueryDto): Promise<Paginated<unknown>> {
    const where = this.buildWhere(query);
    const [items, total] = await Promise.all([
      this.prisma.db.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.auditLog.count({ where }),
    ]);
    return { items, pagination: getPagination(query.page, query.pageSize, total) };
  }

  async findOne(id: string) {
    const log = await this.prisma.db.auditLog.findUnique({ where: { id } });
    if (!log)
      throw new NotFoundException({ code: 'AUDIT_LOG_NOT_FOUND', message: '审计日志不存在' });
    return log;
  }

  async exportRows(query: AuditQueryDto) {
    return this.prisma.db.auditLog.findMany({
      where: this.buildWhere(query),
      orderBy: { createdAt: 'desc' },
      take: 5000,
    });
  }

  /** 供前端展示时参考的脱敏结果，与管理端详情接口保持一致。 */
  sanitizeSnapshot(value: unknown): unknown {
    return redactSensitive(value);
  }
}
