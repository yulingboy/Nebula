import { Module } from '@nestjs/common';
import { AuditModule } from './audit/audit.module';
import { HealthModule } from './health/health.module';
import { JobsModule } from './jobs/jobs.module';
import { SettingsModule } from './settings/settings.module';

/** 运维域：审计、健康检查、任务与系统设置。 */
@Module({
  imports: [AuditModule, HealthModule, JobsModule, SettingsModule],
  exports: [AuditModule],
})
export class OperationsModule {}
