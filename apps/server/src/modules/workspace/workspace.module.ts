import { Module } from '@nestjs/common';
import { AppsModule } from './apps/apps.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { HomeWidgetsModule } from './home-widgets/home-widgets.module';
import { IconsModule } from './icons/icons.module';
import { SearchEnginesModule } from './search-engines/search-engines.module';

/** 工作空间域：仪表盘、应用、图标、小组件与搜索引擎资源。 */
@Module({
  imports: [DashboardModule, AppsModule, IconsModule, HomeWidgetsModule, SearchEnginesModule],
})
export class WorkspaceModule {}
