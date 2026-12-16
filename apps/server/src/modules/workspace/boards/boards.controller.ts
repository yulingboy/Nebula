import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import { BoardAccessService } from './board-access.service';
import { BoardLayoutsService } from './board-layouts.service';
import { BoardWidgetsService } from './board-widgets.service';
import { BoardsService } from './boards.service';
import {
  BoardQueryDto,
  CreateBoardDto,
  CreateWidgetDto,
  SaveBoardLayoutDto,
  SetBoardAccessDto,
  UpdateBoardDto,
} from './dto/boards.dto';

@ApiTags('看板')
@Controller('v1/boards')
export class BoardsController {
  constructor(
    private readonly boards: BoardsService,
    private readonly boardAccess: BoardAccessService,
    private readonly boardLayouts: BoardLayoutsService,
    private readonly boardWidgets: BoardWidgetsService,
  ) {}

  @Get()
  @RequirePermissions('board:list')
  @ApiOperation({ summary: '列举当前用户可见的看板' })
  list(@CurrentUser() user: AuthUser, @Query() query: BoardQueryDto) {
    return this.boards.list(user.id, query);
  }

  @Post()
  @RequirePermissions('board:create')
  create(@CurrentUser() actor: AuthUser, @Body() input: CreateBoardDto) {
    return this.boards.create(actor, input);
  }

  @Put(':id/access')
  @RequirePermissions('board:list')
  setAccess(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: SetBoardAccessDto,
  ) {
    return this.boardAccess.setAccess(actor, id, input);
  }

  @Put(':id/layout')
  @RequirePermissions('board:list')
  saveLayout(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: SaveBoardLayoutDto,
  ) {
    return this.boardLayouts.saveLayout(actor, id, input);
  }

  @Post(':id/widgets')
  @RequirePermissions('widget:use')
  createWidget(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: CreateWidgetDto,
  ) {
    return this.boardWidgets.createWidget(actor, id, input);
  }

  @Get(':id')
  @RequirePermissions('board:list')
  findOne(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.boards.findOne(user.id, id);
  }

  @Patch(':id')
  @RequirePermissions('board:list')
  update(@CurrentUser() actor: AuthUser, @Param('id') id: string, @Body() input: UpdateBoardDto) {
    return this.boards.update(actor, id, input);
  }

  @Delete(':id')
  @RequirePermissions('board:list')
  remove(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.boards.remove(actor, id);
  }
}
