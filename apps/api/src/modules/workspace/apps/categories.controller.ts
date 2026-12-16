import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/apps.dto';
import { CategoriesService } from './categories.service';

@ApiTags('应用分类')
@Controller('v1/categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @RequirePermissions('app:list')
  list() {
    return this.categories.list();
  }

  @Post()
  @RequirePermissions('app:manage-all')
  create(@CurrentUser() actor: AuthUser, @Body() input: CreateCategoryDto) {
    return this.categories.create(actor, input);
  }

  @Patch(':id')
  @RequirePermissions('app:manage-all')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() input: UpdateCategoryDto,
  ) {
    return this.categories.update(actor, id, input);
  }

  @Delete(':id')
  @RequirePermissions('app:manage-all')
  remove(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.categories.remove(actor, id);
  }
}
