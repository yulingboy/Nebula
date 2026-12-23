import { Body, Controller, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import {
  ChangeGroupMembersDto,
  CreateGroupDto,
  SetGroupMembersDto,
  SetGroupPermissionsDto,
  UpdateGroupDto,
} from './dto/groups.dto';
import { GroupAccessService } from './group-access.service';
import { GroupsService } from './groups.service';

@ApiTags('群组')
@Controller('v1/groups')
export class GroupsController {
  constructor(
    private readonly groups: GroupsService,
    private readonly groupAccess: GroupAccessService,
  ) {}

  @Get()
  @RequirePermissions('group:read')
  list() {
    return this.groups.list();
  }

  @Get('options')
  options() {
    return this.groups.options();
  }

  @Get(':id')
  @RequirePermissions('group:read')
  findOne(@Param('id') id: string) {
    return this.groups.findOne(id);
  }

  @Post()
  @RequirePermissions('group:manage')
  create(@CurrentUser() actor: AuthUser, @Body() input: CreateGroupDto) {
    return this.groups.create(actor, input);
  }

  @Patch(':id')
  @RequirePermissions('group:manage')
  update(@CurrentUser() actor: AuthUser, @Param('id') id: string, @Body() input: UpdateGroupDto) {
    return this.groups.update(actor, id, input);
  }

  @Delete(':id')
  @RequirePermissions('group:manage')
  remove(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.groups.remove(actor, id);
  }

  @Patch(':id/members')
  @RequirePermissions('group:assign-members')
  changeMembers(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: ChangeGroupMembersDto,
  ) {
    return this.groupAccess.setMembers(actor, id, input);
  }

  @Put(':id/members')
  @RequirePermissions('group:assign-members')
  setMembers(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: SetGroupMembersDto,
  ) {
    return this.groupAccess.setMembers(actor, id, input);
  }

  @Put(':id/permissions')
  @RequirePermissions('group:assign-permissions')
  setPermissions(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: SetGroupPermissionsDto,
  ) {
    return this.groupAccess.setPermissions(actor, id, input);
  }
}
