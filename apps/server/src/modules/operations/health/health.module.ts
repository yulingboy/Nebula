import { Module } from '@nestjs/common';
import { HealthController, SystemController, SystemLogsController } from './health.controller';
import { HealthService } from './health.service';

@Module({
  controllers: [HealthController, SystemController, SystemLogsController],
  providers: [HealthService],
  exports: [HealthService],
})
export class HealthModule {}
