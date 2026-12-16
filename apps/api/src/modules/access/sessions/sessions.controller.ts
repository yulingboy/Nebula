import { Controller, Delete, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import { SessionQueryDto } from './dto/sessions.dto';
import { SessionsService } from './sessions.service';

@ApiTags('会话')
@Controller('v1/sessions')
export class SessionsController {
  constructor(private readonly sessions: SessionsService) {}

  @Get()
  @RequirePermissions('session:read')
  list(@Query() query: SessionQueryDto, @CurrentUser() user: AuthUser) {
    return this.sessions.list(query, user.sessionId);
  }

  @Delete(':id')
  @RequirePermissions('session:revoke')
  revoke(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.sessions.revoke(actor, id);
  }
}
