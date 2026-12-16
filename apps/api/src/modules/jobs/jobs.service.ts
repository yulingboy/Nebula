import { Injectable, InternalServerErrorException, NotFoundException } from '@nestjs/common';
import { getPagination } from '../../common/dto/pagination.dto';
import type { AuthUser } from '../../common/types/auth-user';
import { PrismaService } from '../../core/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { JobQueryDto } from './dto/jobs.dto';

export interface JobDefinition {
  id: string;
  name: string;
  description: string;
  trigger: string;
}

const JOB_DEFINITIONS: JobDefinition[] = [
  {
    id: 'cleanup-expired-sessions',
    name: '清理过期会话',
    description: '删除数据库中已过期的 Better Auth 会话记录',
    trigger: '手动触发 / 管理员',
  },
  {
    id: 'cleanup-expired-invitations',
    name: '清理过期邀请',
    description: '删除已过期且未使用的用户邀请记录',
    trigger: '手动触发 / 管理员',
  },
];

@Injectable()
export class JobsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(query: JobQueryDto) {
    const [items, total] = await Promise.all([
      this.prisma.db.jobExecution.findMany({
        orderBy: { startedAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.jobExecution.count(),
    ]);
    const definitions = await Promise.all(
      JOB_DEFINITIONS.map(async (definition) => ({
        ...definition,
        lastExecution: await this.prisma.db.jobExecution.findFirst({
          where: { jobName: definition.id },
          orderBy: { startedAt: 'desc' },
        }),
      })),
    );
    return {
      definitions,
      items,
      pagination: getPagination(query.page, query.pageSize, total),
    };
  }

  async run(actor: AuthUser, jobId: string) {
    const definition = JOB_DEFINITIONS.find((job) => job.id === jobId);
    if (!definition) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'JOB_NOT_FOUND',
        message: '任务不存在',
      });
    }
    const execution = await this.prisma.db.jobExecution.create({
      data: { jobName: jobId, status: 'RUNNING' },
    });
    try {
      const result = await this.prisma.db.$transaction(async (tx) => {
        const now = new Date();
        let affected = 0;
        if (jobId === 'cleanup-expired-sessions') {
          affected = (await tx.session.deleteMany({ where: { expiresAt: { lt: now } } })).count;
        } else if (jobId === 'cleanup-expired-invitations') {
          affected = (
            await tx.invitation.deleteMany({
              where: { expiresAt: { lt: now }, usedAt: null },
            })
          ).count;
        }
        const summary = `已清理 ${affected} 条过期记录`;
        await tx.jobExecution.update({
          where: { id: execution.id },
          data: { status: 'SUCCESS', finishedAt: new Date(), resultSummary: summary },
        });
        await this.audit.record(
          {
            actorId: actor.id,
            actorName: actor.name,
            action: 'job.run',
            resourceType: 'JOB',
            resourceId: jobId,
            resourceName: definition.name,
            status: 'SUCCESS',
            description: '手动触发维护任务',
            metadata: { executionId: execution.id, affected },
          },
          tx,
        );
        return { summary, affected };
      });
      return {
        executionId: execution.id,
        jobId,
        status: 'SUCCESS',
        affected: result.affected,
        resultSummary: result.summary,
      };
    } catch (error) {
      const summary = error instanceof Error ? error.message.slice(0, 500) : '未知错误';
      await this.prisma.db.jobExecution.update({
        where: { id: execution.id },
        data: { status: 'FAILURE', finishedAt: new Date(), errorSummary: summary },
      });
      await this.audit.recordFailure({
        actorId: actor.id,
        actorName: actor.name,
        action: 'job.run',
        resourceType: 'JOB',
        resourceId: jobId,
        resourceName: definition.name,
        description: '手动触发维护任务失败',
        metadata: { executionId: execution.id },
      });
      throw new InternalServerErrorException({
        statusCode: 500,
        code: 'JOB_FAILED',
        message: '任务执行失败，已记录错误摘要',
      });
    }
  }
}
