import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import { CreateHomeWidgetDto, UpdateHomeWidgetDto } from './dto/home-widget.dto';
import { HomeWidgetsService } from './home-widgets.service';

@ApiTags('首页小组件')
@Controller('v1/home-widgets')
export class HomeWidgetsController {
  constructor(private readonly widgets: HomeWidgetsService) {}

  @Get()
  list() {
    return this.widgets.list();
  }

  @Post()
  @RequirePermissions('settings:update')
  create(@CurrentUser() actor: AuthUser, @Body() input: CreateHomeWidgetDto) {
    return this.widgets.create(actor, input);
  }

  @Patch(':id')
  @RequirePermissions('settings:update')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: UpdateHomeWidgetDto,
  ) {
    return this.widgets.update(actor, id, input);
  }

  @Delete(':id')
  @RequirePermissions('settings:update')
  remove(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.widgets.remove(actor, id);
  }
}
