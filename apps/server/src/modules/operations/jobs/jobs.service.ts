import {
  Injectable,
  Logger,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { SettingsService } from '../settings/settings.service';
import { getPagination } from '../../../common/dto/pagination.dto';
import type { AuthUser } from '../../../common/types/auth-user';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { JobQueryDto } from './dto/jobs.dto';

export interface JobDefinition {
  id: string;
  name: string;
  description: string;
  trigger: string;
}

export function auditCutoff(now: Date, days: number) {
  if (!Number.isInteger(days) || days < 7 || days > 3650) throw new Error('审计保留天数无效');
  return new Date(now.getTime() - days * 86400000);
}

function definitions(values: Record<string, unknown>): JobDefinition[] {
  const trigger =
    values['operations.autoCleanupScheduleEnabled'] === true
      ? '手动或每天 03:00（北京时间）'
      : '手动';
  return [
    {
      id: 'cleanup-expired-sessions',
      name: '清理过期会话',
      description: '删除已过期的登录会话。',
      trigger,
    },
    {
      id: 'cleanup-expired-verifications',
      name: '清理过期验证令牌',
      description: '删除已过期的验证令牌。',
      trigger,
    },
    {
      id: 'cleanup-audit-logs',
      name: '清理审计日志',
      description: `删除 ${values['security.auditRetentionDays']} 天前的记录。`,
      trigger,
    },
  ];
}

@Injectable()
export class JobsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  async list(query: JobQueryDto) {
    const [items, total] = await Promise.all([
      this.prisma.db.jobExecution.findMany({
        orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.jobExecution.count(),
    ]);
    const jobs = await Promise.all(
      definitions(await this.settings.getValues()).map(async (definition) => ({
        ...definition,
        lastExecution: await this.prisma.db.jobExecution.findFirst({
          where: { jobName: definition.id },
          orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
        }),
      })),
    );
    return {
      definitions: jobs,
      items,
      pagination: getPagination(query.page, query.pageSize, total),
    };
  }

  @Cron('0 0 3 * * *', { timeZone: 'Asia/Shanghai', waitForCompletion: true })
  async scheduledCleanup() {
    const values = await this.settings.getValues();
    if (values['operations.autoCleanupScheduleEnabled'] !== true) return;
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
    // 每个任务独立记录结果，某一项失败不阻塞其余任务。
    const jobs = definitions(values);
    const results = await Promise.allSettled(
      jobs.map((job) => this.execute(null, job, values, day)),
    );
    for (const result of results) if (result.status === 'rejected') throw result.reason;
  }

  async run(actor: AuthUser, jobId: string) {
    const values = await this.settings.getValues();
    const definition = definitions(values).find((job) => job.id === jobId);
    if (!definition) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'JOB_NOT_FOUND',
        message: '任务不存在',
      });
    }
    return this.execute(actor, definition, values);
  }

  async onApplicationBootstrap() {
    try {
      await this.recoverInterrupted();
    } catch (error) {
      Logger.error(error, JobsService.name);
    }
  }

  // 清理事务默认超时 5 秒。租约留足余量，跨实例以 attempt 做条件更新。
  @Cron('0 */5 * * * *', { waitForCompletion: true })
  async recoverInterrupted() {
    const cutoff = new Date(Date.now() - 15 * 60_000);
    const stale = await this.prisma.db.jobExecution.findMany({
      where: { status: 'RUNNING', startedAt: { lt: cutoff } },
      orderBy: { startedAt: 'asc' },
      take: 50,
    });
    if (!stale.length) return;
    const values = await this.settings.getValues();
    const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' });
    for (const row of stale) {
      const job = definitions(values).find((item) => item.id === row.jobName);
      const where = {
        id: row.id,
        attempt: row.attempt,
        status: 'RUNNING' as const,
        startedAt: { lt: cutoff },
      };
      if (
        !job ||
        row.id !== `daily:${day}:${job.id}` ||
        values['operations.autoCleanupScheduleEnabled'] !== true ||
        row.attempt >= 3
      ) {
        await this.prisma.db.jobExecution.updateMany({
          where,
          data: {
            status: 'FAILURE',
            finishedAt: new Date(),
            errorSummary: '执行超时或进程中断，请核对后手动重试',
          },
        });
        continue;
      }
      const claim = await this.prisma.db.jobExecution.updateMany({
        where,
        data: { attempt: { increment: 1 }, startedAt: new Date() },
      });
      if (!claim.count) continue;
      try {
        await this.runClaimed(null, job, values, row.id, row.attempt + 1);
      } catch (error) {
        Logger.error(error, JobsService.name);
      }
    }
  }

  private async execute(
    actor: AuthUser | null,
    definition: JobDefinition,
    values: Record<string, unknown>,
    day?: string,
  ) {
    const jobId = definition.id;
    // 利用执行表主键在多个 API 实例间抢占当日任务，手动执行仍使用独立 ID。
    const id = day ? `daily:${day}:${jobId}` : crypto.randomUUID();
    const claim = await this.prisma.db.jobExecution.createMany({
      data: [{ id, jobName: jobId, status: 'RUNNING' }],
      skipDuplicates: true,
    });
    if (!claim.count) return;
    return this.runClaimed(actor, definition, values, id, 1);
  }

  private async runClaimed(
    actor: AuthUser | null,
    definition: JobDefinition,
    values: Record<string, unknown>,
    id: string,
    attempt: number,
  ) {
    const jobId = definition.id;
    const source = actor ? '手动' : '定时';
    try {
      const result = await this.prisma.db.$transaction(async (tx) => {
        const now = new Date();
        let affected = 0;
        if (jobId === 'cleanup-expired-sessions') {
          affected = (await tx.session.deleteMany({ where: { expiresAt: { lt: now } } })).count;
        } else if (jobId === 'cleanup-expired-verifications') {
          affected = (await tx.verification.deleteMany({ where: { expiresAt: { lt: now } } }))
            .count;
        } else if (jobId === 'cleanup-audit-logs') {
          const cutoff = auditCutoff(now, Number(values['security.auditRetentionDays']));
          affected = (await tx.auditLog.deleteMany({ where: { createdAt: { lt: cutoff } } })).count;
        }
        const summary = `${source}清理 ${affected} 条记录`;
        await tx.jobExecution.update({
          where: { id, attempt, status: 'RUNNING' },
          data: { status: 'SUCCESS', finishedAt: new Date(), resultSummary: summary },
        });
        await this.audit.record(
          {
            actorId: actor?.id,
            actorName: actor?.name ?? '系统调度',
            action: 'job.run',
            resourceType: 'JOB',
            resourceId: jobId,
            resourceName: definition.name,
            status: 'SUCCESS',
            description: `${source}触发维护任务`,
            metadata: { executionId: id, attempt, affected },
          },
          tx,
        );
        return { summary, affected };
      });
      return {
        executionId: id,
        jobId,
        status: 'SUCCESS',
        affected: result.affected,
        resultSummary: result.summary,
      };
    } catch (error) {
      const summary = error instanceof Error ? error.message.slice(0, 500) : '未知错误';
      const failed = await this.prisma.db.jobExecution.updateMany({
        where: { id, attempt, status: 'RUNNING' },
        data: {
          status: 'FAILURE',
          finishedAt: new Date(),
          errorSummary: `${source}执行失败：${summary}`,
        },
      });
      if (!failed.count) return;
      await this.audit.recordFailure({
        actorId: actor?.id,
        actorName: actor?.name ?? '系统调度',
        action: 'job.run',
        resourceType: 'JOB',
        resourceId: jobId,
        resourceName: definition.name,
        description: `${source}触发维护任务失败`,
        metadata: { executionId: id, attempt },
      });
      throw new InternalServerErrorException({
        statusCode: 500,
        code: 'JOB_FAILED',
        message: '任务执行失败，已记录错误摘要',
      });
    }
  }
}
