import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AppsController } from './apps.controller';
import { AppsService, CategoriesService } from './apps.service';
import { CategoriesController } from './categories.controller';

@Module({
  imports: [AuditModule],
  controllers: [AppsController, CategoriesController],
  providers: [AppsService, CategoriesService],
})
export class AppsModule {}
