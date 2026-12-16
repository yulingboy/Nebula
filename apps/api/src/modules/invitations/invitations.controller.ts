import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../common/types/auth-user';
import {
  AcceptInvitationDto,
  CreateInvitationDto,
  InvitationQueryDto,
} from './dto/invitations.dto';
import { InvitationsService } from './invitations.service';

@ApiTags('邀请')
@Controller('v1/invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Post('accept')
  @Public()
  @HttpCode(201)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  accept(@Body() input: AcceptInvitationDto) {
    return this.invitations.accept(input);
  }

  @Get()
  @RequirePermissions('user:read')
  list(@Query() query: InvitationQueryDto) {
    return this.invitations.list(query);
  }

  @Post()
  @RequirePermissions('user:invite')
  create(@CurrentUser() actor: AuthUser, @Body() input: CreateInvitationDto) {
    return this.invitations.create(actor, input);
  }

  @Delete(':id')
  @RequirePermissions('user:invite')
  revoke(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.invitations.revoke(actor, id);
  }
}
