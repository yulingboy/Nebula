import { ScheduleModule } from '@nestjs/schedule';
import { SettingsModule } from '../settings/settings.module';
import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { JobsController } from './jobs.controller';
import { JobsService } from './jobs.service';

@Module({
  imports: [AuditModule, SettingsModule, ScheduleModule.forRoot()],
  controllers: [JobsController],
  providers: [JobsService],
})
export class JobsModule {}
