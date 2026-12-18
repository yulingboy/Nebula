import { Module } from '@nestjs/common';
import { AuditModule } from '../../operations/audit/audit.module';
import { SettingsModule } from '../../operations/settings/settings.module';
import { AppAccessService } from './app-access.service';
import { AppsController } from './apps.controller';
import { AppsService } from './apps.service';
import { CategoriesService } from './categories.service';
import { CategoriesController } from './categories.controller';

@Module({
  imports: [AuditModule, SettingsModule],
  controllers: [AppsController, CategoriesController],
  providers: [AppsService, AppAccessService, CategoriesService],
})
export class AppsModule {}
