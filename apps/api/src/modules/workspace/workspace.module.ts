import { Module } from '@nestjs/common';
import { AppsModule } from './apps/apps.module';
import { BoardsModule } from './boards/boards.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { IconsModule } from './icons/icons.module';

/** 工作空间域：仪表盘、应用、看板与图标资源。 */
@Module({
  imports: [DashboardModule, AppsModule, BoardsModule, IconsModule],
})
export class WorkspaceModule {}
