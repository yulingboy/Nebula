import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { BoardsController } from './boards.controller';
import { BoardsService, WidgetDefinitionsService } from './boards.service';
import { WidgetsController } from './widgets.controller';

@Module({
  imports: [AuditModule],
  controllers: [BoardsController, WidgetsController],
  providers: [BoardsService, WidgetDefinitionsService],
})
export class BoardsModule {}
