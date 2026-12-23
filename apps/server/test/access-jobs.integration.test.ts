import { test, expect, describe, afterAll } from 'bun:test';
import type { Prisma } from '@workspace/database';
import { ConfigService } from '@nestjs/config';
import type { PinoLogger } from 'nestjs-pino';
import { PrismaService } from '../src/core/database/prisma.service';
import { RedisService } from '../src/core/redis/redis.service';
import { AuthorizationService } from '../src/core/authorization/authorization.service';
import { AuditService } from '../src/modules/operations/audit/audit.service';
import type { RequestContextService } from '../src/core/context/request-context.service';
import { GroupsService } from '../src/modules/access/groups/groups.service';
import { GroupAccessService } from '../src/modules/access/groups/group-access.service';
import { accessVersion } from '../src/modules/access/groups/group.shared';
import { JobsService } from '../src/modules/operations/jobs/jobs.service';
import type { SettingsService } from '../src/modules/operations/settings/settings.service';

// Only run against explicitly provisioned, disposable integration services.
const database = process.env.INTEGRATION_DATABASE_URL;
const cache = process.env.INTEGRATION_REDIS_URL;
if (database && cache)
  describe('PostgreSQL + Redis', () => {
    const config = new ConfigService({
      DATABASE_URL: database,
      REDIS_URL: cache,
      NODE_ENV: 'test',
    });
    const logger = { setContext() {}, warn: console.warn } as unknown as PinoLogger;
    const prisma = new PrismaService(config);
    const { db } = prisma;
    const redis = new RedisService(config, logger);
    const auth = new AuthorizationService(prisma, redis, config, logger);
    const audit = new AuditService(prisma, {} as RequestContextService);
    const groups = new GroupsService(prisma, auth, audit);
    const access = new GroupAccessService(prisma, auth, audit);
    const uid = crypto.randomUUID();
    const actor = {
      id: uid,
      name: 'integration',
      email: uid + '@example.test',
      createdAt: new Date(),
      sessionId: uid,
    };
    afterAll(async () => {
      await db.auditLog.deleteMany({ where: { actorId: uid } });
      await db.group.deleteMany({ where: { name: { startsWith: uid } } });
      await db.user.deleteMany({ where: { id: uid } });
      await Promise.all([prisma.onModuleDestroy(), redis.onModuleDestroy()]);
    });
    test('concurrent edits have one winner and deletion bypasses cached grants', async () => {
      await db.user.create({ data: { id: uid, name: actor.name, email: actor.email } });
      const group = await db.group.create({ data: { name: uid } });
      const change = { added: [uid], removed: [], version: accessVersion([]) };
      const results = await Promise.allSettled([
        access.setMembers(actor, group.id, change),
        access.setMembers(actor, group.id, change),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(results.find((r) => r.status === 'rejected')?.reason.getStatus()).toBe(409);
      await db.groupPermission.create({ data: { groupId: group.id, permission: 'user:read' } });
      expect((await auth.getEffectivePermissions(uid)).has('user:read')).toBe(true);
      expect(await redis.client.get(redis.key('permission:user', uid, 1))).toContain('user:read');
      await groups.remove(actor, group.id);
      expect((await db.user.findUniqueOrThrow({ where: { id: uid } })).permissionVersion).toBe(2);
      expect((await auth.getEffectivePermissions(uid)).has('user:read')).toBe(false);
    });
    test('deletion takes its membership snapshot after a competing writer commits', async () => {
      const user = await db.user.create({ data: { name: uid, email: uid + '-race@example.test' } });
      const group = await db.group.create({ data: { name: uid + '-race' } });
      let notify!: () => void;
      const waiting = new Promise<void>((resolve) => {
        notify = resolve;
      });
      class ObservedAuthorization extends AuthorizationService {
        override async lockAccessChanges(tx: Prisma.TransactionClient) {
          notify();
          return super.lockAccessChanges(tx);
        }
      }
      const remover = new GroupsService(
        prisma,
        new ObservedAuthorization(prisma, redis, config, logger),
        audit,
      );
      let deletion: ReturnType<GroupsService['remove']> | undefined;
      try {
        await db.$transaction(async (tx) => {
          await auth.lockAccessChanges(tx);
          await tx.groupMember.create({ data: { groupId: group.id, userId: user.id } });
          await auth.bumpPermissionVersions(tx, [user.id]);
          deletion = remover.remove({ ...actor, id: user.id }, group.id);
          await waiting;
        });
        await deletion;
        expect(
          (await db.user.findUniqueOrThrow({ where: { id: user.id } })).permissionVersion,
        ).toBe(2);
      } finally {
        await db.auditLog.deleteMany({ where: { actorId: user.id } });
        await db.user.delete({ where: { id: user.id } });
      }
    });

    test('removing the final administrators rolls back membership and versions', async () => {
      const group = await db.group.findUniqueOrThrow({
        where: { systemKey: 'administrators' },
        include: { members: true },
      });
      const ids = group.members.map((member) => member.userId);
      expect(ids.length).toBeGreaterThan(0);
      const snapshot = () =>
        db.user.findMany({
          where: { groupMemberships: { some: { groupId: group.id } } },
          select: { id: true, permissionVersion: true },
          orderBy: { id: 'asc' },
        });
      const before = await snapshot();
      await expect(
        access.setMembers(actor, group.id, { userIds: [], version: accessVersion(ids) }),
      ).rejects.toMatchObject({ response: { code: 'LAST_ADMINISTRATOR' } });
      expect(await snapshot()).toEqual(before);
    });
    test('two recovery workers only commit one cleanup and never replay manual jobs', async () => {
      const jobName = 'cleanup-expired-verifications';
      const id =
        'daily:' +
        new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Shanghai' }) +
        ':' +
        jobName;
      const startedAt = new Date(Date.now() - 3600000);
      const jobs = new JobsService(prisma, audit, {
        getValues: async () => ({ 'operations.autoCleanupScheduleEnabled': true }),
      } as unknown as SettingsService);
      await db.jobExecution.createMany({
        data: [id, uid].map((key) => ({ id: key, jobName, startedAt, status: 'RUNNING' as const })),
      });
      try {
        await Promise.all([jobs.recoverInterrupted(), jobs.recoverInterrupted()]);
        expect(await db.jobExecution.findUnique({ where: { id } })).toMatchObject({
          status: 'SUCCESS',
          attempt: 2,
        });
        expect(await db.jobExecution.findUnique({ where: { id: uid } })).toMatchObject({
          status: 'FAILURE',
          attempt: 1,
        });
        expect(
          await db.auditLog.count({
            where: { action: 'job.run', metadata: { path: ['executionId'], equals: id } },
          }),
        ).toBe(1);
      } finally {
        await db.auditLog.deleteMany({
          where: { action: 'job.run', metadata: { path: ['executionId'], equals: id } },
        });
        await db.jobExecution.deleteMany({ where: { id: { in: [id, uid] } } });
      }
    });
  });
