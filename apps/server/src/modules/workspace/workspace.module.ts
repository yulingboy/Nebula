import { Module } from '@nestjs/common';
import { AppsModule } from './apps/apps.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { IconsModule } from './icons/icons.module';

/** 工作空间域：仪表盘、应用与图标资源。 */
@Module({
  imports: [DashboardModule, AppsModule, IconsModule],
})
export class WorkspaceModule {}
