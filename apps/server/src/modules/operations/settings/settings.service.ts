import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { systemLogBuffer } from '../../../core/logger/system-log-buffer';
import { PinoLogger } from 'nestjs-pino';
import type { AuthUser } from '../../../common/types/auth-user';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SETTING_CATEGORIES, SETTING_DEFINITIONS, getSettingDefinition } from './settings.registry';

// 旧开关只保存意向，不能把旧的 true 当成自动删除历史记录的授权。
function storageKey(key: string) {
  return key === 'operations.autoCleanupScheduleEnabled' ? 'operations.scheduledCleanupOptIn' : key;
}

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly logger: PinoLogger,
    private readonly authorization: AuthorizationService,
  ) {
    this.logger.setContext(SettingsService.name);
  }

  async onApplicationBootstrap() {
    const values = await this.getValues();
    systemLogBuffer.resize(Number(values['operations.systemLogRetentionLines']));
  }

  async minimumPasswordLength() {
    const values = await this.getValues();
    return Number(values['security.minPasswordLength']);
  }

  async getValues(): Promise<Record<string, unknown>> {
    const overrides = await this.prisma.db.systemSetting.findMany({
      where: { key: { in: SETTING_DEFINITIONS.map((item) => storageKey(item.key)) } },
      select: { key: true, value: true },
    });
    const overrideMap = new Map(overrides.map((item) => [item.key, item.value]));
    const values: Record<string, unknown> = {};
    for (const definition of SETTING_DEFINITIONS) {
      const candidate = overrideMap.has(storageKey(definition.key))
        ? overrideMap.get(storageKey(definition.key))
        : definition.defaultValue;
      const parsed = definition.schema.safeParse(candidate);
      if (parsed.success) {
        values[definition.key] = parsed.data;
      } else {
        this.logger.warn({ key: definition.key }, '存储的系统设置无效，已回退到代码默认值');
        values[definition.key] = definition.defaultValue;
      }
    }
    return values;
  }

  async getAll() {
    const values = await this.getValues();
    return {
      values,
      items: SETTING_DEFINITIONS.map((definition) => ({
        key: definition.key,
        label: definition.label,
        description: definition.description,
        category: definition.category,
        inputType: definition.inputType,
        ...(definition.options ? { options: definition.options } : {}),
        ...(definition.min !== undefined ? { min: definition.min } : {}),
        ...(definition.max !== undefined ? { max: definition.max } : {}),
        sensitive: definition.sensitive,
        restartRequired: definition.restartRequired,
        value: values[definition.key],
        defaultValue: definition.defaultValue,
      })),
      categories: SETTING_CATEGORIES,
    };
  }

  async update(actor: AuthUser, input: Record<string, unknown>) {
    const entries = Object.entries(input);
    if (entries.length === 0) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'EMPTY_SETTINGS_UPDATE',
        message: '至少需要提供一个设置值',
      });
    }
    const validated: Record<string, unknown> = {};
    const errors: string[] = [];
    for (const [key, value] of entries) {
      const definition = getSettingDefinition(key);
      if (!definition) {
        errors.push(`${key}: 未注册的设置项`);
        continue;
      }
      const result = definition.schema.safeParse(value);
      if (!result.success) {
        errors.push(`${key}: ${result.error.issues.map((issue) => issue.message).join('；')}`);
      } else {
        validated[key] = result.data;
      }
    }
    if (errors.length > 0) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_SETTINGS',
        message: errors.join(' | '),
      });
    }

    if (
      'operations.autoCleanupScheduleEnabled' in validated ||
      'security.auditRetentionDays' in validated
    ) {
      await this.authorization.assertPermissions(actor.id, ['job:manage']);
    }
    const before = await this.getValues();
    const result = await this.prisma.db.$transaction(async (tx) => {
      for (const [key, value] of Object.entries(validated)) {
        await tx.systemSetting.upsert({
          where: { key: storageKey(key) },
          update: { value: value as Prisma.InputJsonValue, updatedBy: actor.id },
          create: {
            key: storageKey(key),
            value: value as Prisma.InputJsonValue,
            updatedBy: actor.id,
            description: getSettingDefinition(key)?.description ?? null,
          },
        });
      }
      const after = { ...before, ...validated };
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'settings.update',
          resourceType: 'SYSTEM_SETTING',
          resourceId: 'global',
          resourceName: '系统设置',
          status: 'SUCCESS',
          description: '修改系统设置',
          before: Object.fromEntries(Object.keys(validated).map((key) => [key, before[key]])),
          after: Object.fromEntries(Object.keys(validated).map((key) => [key, after[key]])),
        },
        tx,
      );
      // 事务内的 getValues() 会从另一条连接读到提交前数据，因此直接返回合并结果。
      return { values: after };
    });
    const capacity = validated['operations.systemLogRetentionLines'];
    if (typeof capacity === 'number') systemLogBuffer.resize(capacity);
    return result;
  }
}
