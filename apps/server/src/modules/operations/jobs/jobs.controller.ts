import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import { JobQueryDto } from './dto/jobs.dto';
import { JobsService } from './jobs.service';

@ApiTags('任务')
@Controller('v1/jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  @RequirePermissions('job:read')
  list(@Query() query: JobQueryDto) {
    return this.jobs.list(query);
  }

  @Post(':id/run')
  @RequirePermissions('job:manage')
  run(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.jobs.run(actor, id);
  }
}
