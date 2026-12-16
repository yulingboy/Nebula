import { Module } from '@nestjs/common';
import { AuditModule } from '../../operations/audit/audit.module';
import { BoardAccessService } from './board-access.service';
import { BoardLayoutsService } from './board-layouts.service';
import { BoardWidgetsService } from './board-widgets.service';
import { BoardsController } from './boards.controller';
import { BoardsService } from './boards.service';
import { WidgetDefinitionsService } from './widget-definitions.service';
import { WidgetsController } from './widgets.controller';

@Module({
  imports: [AuditModule],
  controllers: [BoardsController, WidgetsController],
  providers: [
    BoardsService,
    BoardAccessService,
    BoardLayoutsService,
    BoardWidgetsService,
    WidgetDefinitionsService,
  ],
})
export class BoardsModule {}
