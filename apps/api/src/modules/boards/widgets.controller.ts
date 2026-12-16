import { Body, Controller, Delete, Get, Param, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../common/types/auth-user';
import { BoardsService, WidgetDefinitionsService } from './boards.service';
import { UpdateWidgetDto } from './dto/boards.dto';

@ApiTags('组件')
@Controller('v1/widgets')
export class WidgetsController {
  constructor(
    private readonly boards: BoardsService,
    private readonly definitions: WidgetDefinitionsService,
  ) {}

  @Get('definitions')
  @RequirePermissions('widget:use')
  listDefinitions() {
    return this.definitions.definitions();
  }

  @Patch(':id')
  @RequirePermissions('widget:use')
  update(@CurrentUser() actor: AuthUser, @Param('id') id: string, @Body() input: UpdateWidgetDto) {
    return this.boards.updateWidget(actor, id, input);
  }

  @Delete(':id')
  @RequirePermissions('widget:use')
  remove(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.boards.deleteWidget(actor, id);
  }
}
