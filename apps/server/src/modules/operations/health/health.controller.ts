import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../../../common/decorators/public.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { SystemLogQueryDto } from './dto/log-query.dto';
import { HealthService } from './health.service';

@ApiTags('健康检查')
@Controller('v1/health')
export class HealthController {
  constructor(private readonly system: HealthService) {}

  @Get('live')
  @Public()
  @SkipThrottle()
  live() {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  @Get('ready')
  @Public()
  @SkipThrottle()
  async ready(@Res({ passthrough: true }) response: Response) {
    const result = await this.system.checkHealth();
    if (!result.ok) response.status(503);
    return {
      status: result.ok ? 'ok' : 'unavailable',
      checks: result.checks,
      timestamp: result.timestamp,
    };
  }
}

@ApiTags('系统')
@Controller('v1/system')
export class SystemController {
  constructor(private readonly system: HealthService) {}

  @Get('health')
  @RequirePermissions('system:read')
  health() {
    return this.system.detailedHealth();
  }
}

@ApiTags('系统日志')
@Controller('v1/system-logs')
export class SystemLogsController {
  constructor(private readonly system: HealthService) {}

  @Get()
  @RequirePermissions('log:read')
  logs(@Query() query: SystemLogQueryDto) {
    return this.system.queryLogs(query);
  }
}
