import { Module } from '@nestjs/common';
import { HealthController, SystemController, SystemLogsController } from './health.controller';
import { SystemService } from './system.service';

@Module({
  controllers: [HealthController, SystemController, SystemLogsController],
  providers: [SystemService],
  exports: [SystemService],
})
export class SystemModule {}
