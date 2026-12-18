import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import {
  CreateAppPermissionPointDto,
  UpdateAppPermissionPointDto,
} from './dto/app-permission-point.dto';
import { PermissionsService } from './permissions.service';

@ApiTags('权限查询')
@Controller('v1/permissions')
export class PermissionsController {
  constructor(private readonly permissions: PermissionsService) {}

  @Get()
  @RequirePermissions('permission:read')
  @ApiOperation({ summary: '权限目录（系统权限与各应用功能权限点）' })
  list() {
    return this.permissions.list();
  }

  @Post('app-points')
  @RequirePermissions('group:assign-permissions')
  @ApiOperation({ summary: '为应用新增功能权限点' })
  create(@CurrentUser() actor: AuthUser, @Body() input: CreateAppPermissionPointDto) {
    return this.permissions.create(actor, input);
  }

  @Patch('app-points/:id')
  @RequirePermissions('group:assign-permissions')
  @ApiOperation({ summary: '修改应用功能权限点名称或描述' })
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: UpdateAppPermissionPointDto,
  ) {
    return this.permissions.update(actor, id, input);
  }

  @Delete('app-points/:id')
  @RequirePermissions('group:assign-permissions')
  @ApiOperation({ summary: '删除应用功能权限点及其群组授权' })
  remove(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.permissions.remove(actor, id);
  }
}
