import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import { UpdateSettingsDto } from './dto/settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('系统设置')
@Controller('v1/settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @RequirePermissions('settings:read')
  get() {
    return this.settings.getAll();
  }

  @Patch()
  @RequirePermissions('settings:update')
  update(@CurrentUser() actor: AuthUser, @Body() input: UpdateSettingsDto) {
    return this.settings.update(actor, input.values);
  }
}
