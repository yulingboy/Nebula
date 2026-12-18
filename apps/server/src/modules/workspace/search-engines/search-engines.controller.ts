import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import { CreateSearchEngineDto, UpdateSearchEngineDto } from './dto/search-engine.dto';
import { SearchEnginesService } from './search-engines.service';

@ApiTags('搜索引擎')
@Controller('v1/search-engines')
export class SearchEnginesController {
  constructor(private readonly engines: SearchEnginesService) {}

  @Get()
  list() {
    return this.engines.list();
  }

  @Post()
  @RequirePermissions('settings:update')
  create(@CurrentUser() actor: AuthUser, @Body() input: CreateSearchEngineDto) {
    return this.engines.create(actor, input);
  }

  @Patch(':id')
  @RequirePermissions('settings:update')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: UpdateSearchEngineDto,
  ) {
    return this.engines.update(actor, id, input);
  }

  @Delete(':id')
  @RequirePermissions('settings:update')
  remove(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.engines.remove(actor, id);
  }
}
