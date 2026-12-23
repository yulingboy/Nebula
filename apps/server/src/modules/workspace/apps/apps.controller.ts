import { AppQueryService } from './app-query.service';
import { AppFavoriteService } from './app-favorite.service';
import { AppHealthService } from './app-health.service';
import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import {
  AppQueryDto,
  CreateAppDto,
  SetAppAccessDto,
  TransferAppOwnerDto,
  UpdateAppDto,
} from './dto/apps.dto';
import { AppAccessService } from './app-access.service';
import { AppsService } from './apps.service';

@ApiTags('应用')
@Controller('v1/apps')
export class AppsController {
  constructor(
    private readonly apps: AppsService,
    private readonly queries: AppQueryService,
    private readonly favorites: AppFavoriteService,
    private readonly health: AppHealthService,
    private readonly appAccess: AppAccessService,
  ) {}

  @Get()
  @RequirePermissions('app:list')
  @ApiOperation({ summary: '查询当前用户可见的应用（服务端 ACL 过滤）' })
  list(@CurrentUser() user: AuthUser, @Query() query: AppQueryDto) {
    return this.queries.list(user.id, query);
  }

  @Get('catalog')
  @RequirePermissions('app:list')
  @ApiOperation({ summary: '当前用户可见的轻量应用目录' })
  catalog(@CurrentUser() user: AuthUser) {
    return this.queries.catalog(user.id);
  }

  @Post()
  @RequirePermissions('app:create')
  create(@CurrentUser() actor: AuthUser, @Body() input: CreateAppDto) {
    return this.apps.create(actor, input);
  }

  @Put(':id/access')
  @RequirePermissions('app:list')
  setAccess(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: SetAppAccessDto,
  ) {
    return this.appAccess.setAccess(actor, id, input);
  }

  @Put(':id/owner')
  @RequirePermissions('app:manage-all')
  transferOwner(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: TransferAppOwnerDto,
  ) {
    return this.apps.transferOwner(actor, id, input);
  }

  @Post(':id/favorite')
  @RequirePermissions('app:list')
  favorite(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.favorites.setFavorite(user.id, id, true);
  }

  @Delete(':id/favorite')
  @RequirePermissions('app:list')
  unfavorite(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.favorites.setFavorite(user.id, id, false);
  }

  @Post(':id/health-check')
  @RequirePermissions('app:list')
  @ApiOperation({ summary: '执行单次应用健康检查' })
  checkHealth(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.health.checkHealth(user.id, id);
  }

  @Get(':id')
  @RequirePermissions('app:list')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.queries.findOne(user.id, id);
  }

  @Patch(':id')
  @RequirePermissions('app:list')
  update(@CurrentUser() actor: AuthUser, @Param('id') id: string, @Body() input: UpdateAppDto) {
    return this.apps.update(actor, id, input);
  }

  @Delete(':id')
  @RequirePermissions('app:list')
  remove(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.apps.remove(actor, id);
  }
}
