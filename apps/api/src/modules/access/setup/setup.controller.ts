import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../../common/decorators/public.decorator';
import { InitializeSetupDto } from './setup.dto';
import { SetupService } from './setup.service';

@ApiTags('初始化')
@Public()
@Controller('v1/setup')
export class SetupController {
  constructor(private readonly setup: SetupService) {}

  @Get('status')
  @ApiOperation({ summary: '读取系统是否需要初始化（公开）' })
  status() {
    return this.setup.status();
  }

  @Post('initialize')
  @HttpCode(201)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: '使用一次性 SETUP_TOKEN 创建首个管理员' })
  initialize(@Body() input: InitializeSetupDto) {
    return this.setup.initialize(input);
  }
}
