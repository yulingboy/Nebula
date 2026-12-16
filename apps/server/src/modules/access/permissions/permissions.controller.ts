import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import { PERMISSION_DEFINITIONS, PERMISSION_GROUPS } from '@workspace/permissions';

@ApiTags('权限查询')
@Controller('v1/permissions')
export class PermissionsController {
  @Get()
  @RequirePermissions('permission:read')
  @ApiOperation({ summary: '只读权限目录（授权在群组与资源页面完成）' })
  list() {
    return { items: PERMISSION_DEFINITIONS, groups: PERMISSION_GROUPS };
  }
}
