import { Module } from '@nestjs/common';
import { AuditModule } from '../../operations/audit/audit.module';
import { SearchEnginesController } from './search-engines.controller';
import { SearchEnginesService } from './search-engines.service';

@Module({
  imports: [AuditModule],
  controllers: [SearchEnginesController],
  providers: [SearchEnginesService],
})
export class SearchEnginesModule {}
