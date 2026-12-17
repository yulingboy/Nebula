import { Module } from '@nestjs/common';
import { AuditModule } from '../../operations/audit/audit.module';
import { HomeWidgetsController } from './home-widgets.controller';
import { HomeWidgetsService } from './home-widgets.service';

@Module({
  imports: [AuditModule],
  controllers: [HomeWidgetsController],
  providers: [HomeWidgetsService],
})
export class HomeWidgetsModule {}
