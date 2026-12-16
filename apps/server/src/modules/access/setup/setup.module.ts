import { Module } from '@nestjs/common';
import { AuditModule } from '../../operations/audit/audit.module';
import { SettingsModule } from '../../operations/settings/settings.module';
import { SetupController } from './setup.controller';
import { SetupService } from './setup.service';

@Module({
  imports: [AuditModule, SettingsModule],
  controllers: [SetupController],
  providers: [SetupService],
  exports: [SetupService],
})
export class SetupModule {}
