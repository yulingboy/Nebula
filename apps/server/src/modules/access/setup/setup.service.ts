import {
  ConflictException,
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ALL_PERMISSION_IDS,
  DEFAULT_MEMBER_PERMISSIONS,
  SYSTEM_GROUPS,
} from '@workspace/permissions';
import { hashPassword } from '@workspace/auth';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../../../core/database/prisma.service';
import { randomDefaultAvatar } from '../../../common/utils/default-avatar';
import { AuditService } from '../../operations/audit/audit.service';
import { SettingsService } from '../../operations/settings/settings.service';
import type { InitializeSetupDto } from './setup.dto';

@Injectable()
export class SetupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly settings: SettingsService,
  ) {}

  async status() {
    const [userCount, setting, values] = await Promise.all([
      this.prisma.db.user.count(),
      this.prisma.db.systemSetting.findUnique({ where: { key: 'setup.initialized' } }),
      this.settings.getValues(),
    ]);
    // 实际存在用户就视为已初始化，避免历史数据缺少 setup.initialized
    // 标记时把管理员再次引导到已失效的 /setup 流程。
    return {
      initialized: userCount > 0 || Boolean(setting),
      userCount,
      siteName: String(values['general.siteName'] ?? 'Workspace'),
      defaultTheme: values['appearance.defaultTheme'],
      primaryColor: values['appearance.primaryColor'],
      siteDescription: String(values['general.siteDescription'] ?? ''),
      loginNotice: String(
        values['general.loginNotice'] ?? '登录即表示你正在访问受保护的内部系统。',
      ),
    };
  }

  private assertSetupToken(provided: string): void {
    const expected = this.config.get<string>('SETUP_TOKEN');
    if (!expected) {
      throw new ServiceUnavailableException({
        statusCode: 503,
        code: 'SETUP_DISABLED',
        message: '未配置 SETUP_TOKEN，初始化入口不可用',
      });
    }
    const left = Buffer.from(provided);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !timingSafeEqual(left, right)) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: 'INVALID_SETUP_TOKEN',
        message: '初始化令牌无效',
      });
    }
  }

  async initialize(input: InitializeSetupDto) {
    this.assertSetupToken(input.token);
    const email = input.email.trim().toLowerCase();
    const name = input.name.trim();
    const passwordHash = await hashPassword(input.password);
    const userId = randomUUID();

    try {
      return await this.prisma.db.$transaction(async (tx) => {
        // 数据库级互斥：并发初始化中只有一个请求能创建管理员。
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(730002) IS NULL AS locked`;
        const [existingUsers, initialized] = await Promise.all([
          tx.user.count(),
          tx.systemSetting.findUnique({ where: { key: 'setup.initialized' } }),
        ]);
        if (existingUsers > 0 || initialized) {
          throw new ConflictException({
            statusCode: 409,
            code: 'ALREADY_INITIALIZED',
            message: '系统已完成初始化',
          });
        }

        for (const group of SYSTEM_GROUPS) {
          await tx.group.upsert({
            where: { systemKey: group.systemKey },
            update: { description: group.description, color: group.color },
            create: {
              name: group.name,
              systemKey: group.systemKey,
              description: group.description,
              color: group.color,
              type: 'SYSTEM',
            },
          });
        }
        const administrators = await tx.group.findUniqueOrThrow({
          where: { systemKey: 'administrators' },
        });
        const members = await tx.group.findUniqueOrThrow({ where: { systemKey: 'members' } });

        await tx.groupPermission.createMany({
          data: ALL_PERMISSION_IDS.map((permission) => ({
            groupId: administrators.id,
            permission,
          })),
          skipDuplicates: true,
        });
        await tx.groupPermission.createMany({
          data: DEFAULT_MEMBER_PERMISSIONS.map((permission) => ({
            groupId: members.id,
            permission,
          })),
          skipDuplicates: true,
        });

        const user = await tx.user.create({
          data: {
            id: userId,
            name,
            email,
            image: randomDefaultAvatar(),
            emailVerified: true,
            accounts: {
              create: {
                accountId: userId,
                providerId: 'credential',
                password: passwordHash,
              },
            },
            preference: { create: {} },
            groupMemberships: { create: { groupId: administrators.id } },
          },
          select: { id: true, name: true, email: true, createdAt: true },
        });
        const settingValue = {
          initializedAt: new Date().toISOString(),
          administratorId: user.id,
        };
        await tx.systemSetting.upsert({
          where: { key: 'setup.initialized' },
          update: { value: settingValue, updatedBy: user.id },
          create: { key: 'setup.initialized', value: settingValue, updatedBy: user.id },
        });
        await this.audit.record(
          {
            actorId: user.id,
            action: 'setup.complete',
            resourceType: 'SETUP',
            resourceId: 'initial',
            resourceName: '系统初始化',
            status: 'SUCCESS',
            description: '首次初始化创建管理员与系统群组',
            after: { userId: user.id, email: user.email, groups: ['administrators'] },
          },
          tx,
        );
        return { initialized: true, user };
      });
    } catch (error) {
      await this.audit.recordFailure({
        actorType: 'ANONYMOUS',
        action: 'setup.failed',
        resourceType: 'SETUP',
        resourceId: 'initial',
        description: '首次初始化失败',
        metadata: { reason: error instanceof Error ? error.name : 'unknown' },
      });
      throw error;
    }
  }

  assertNotInitialized(status: { initialized: boolean }): void {
    if (status.initialized) {
      throw new ForbiddenException({
        statusCode: 409,
        code: 'ALREADY_INITIALIZED',
        message: '系统已完成初始化',
      });
    }
  }
}
