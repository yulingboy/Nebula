import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import { CreateUserDto, UpdateMeDto, UpdateUserDto, UserQueryDto } from './dto/users.dto';
import { UsersService } from './users.service';

@ApiTags('用户')
@Controller('v1/users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.users.me(user);
  }

  @Get('me/permissions')
  async myPermissions(@CurrentUser() user: AuthUser) {
    const result = await this.users.me(user);
    return { permissions: result.permissions, groups: result.groups };
  }

  @Get()
  @RequirePermissions('user:read')
  list(@Query() query: UserQueryDto) {
    return this.users.list(query);
  }

  @Get('options')
  @RequirePermissions('user:read')
  options(@Query() query: UserQueryDto) {
    return this.users.options(query);
  }

  @Post()
  @RequirePermissions('user:manage')
  create(@CurrentUser() actor: AuthUser, @Body() input: CreateUserDto) {
    return this.users.create(actor, input);
  }

  @Get(':id/permissions')
  @RequirePermissions('permission:read')
  permissions(@Param('id') id: string) {
    return this.users.permissionsFor(id);
  }

  @Patch('me')
  updateMe(@CurrentUser() user: AuthUser, @Body() input: UpdateMeDto) {
    return this.users.updateMe(user, input);
  }

  @Patch(':id')
  @RequirePermissions('user:manage')
  update(@CurrentUser() actor: AuthUser, @Param('id') id: string, @Body() input: UpdateUserDto) {
    return this.users.update(actor, id, input);
  }

  @Delete(':id')
  @RequirePermissions('user:manage')
  remove(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.users.remove(actor, id);
  }
}
