import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import type { Response } from 'express';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import { IconQueryDto } from './dto/icons.dto';
import { IconsService } from './icons.service';

@ApiTags('图标')
@Controller('v1/icons')
export class IconsController {
  constructor(private readonly icons: IconsService) {}

  @Get()
  @RequirePermissions('icon:read')
  list(@Query() query: IconQueryDto) {
    return this.icons.list(query);
  }

  @Post()
  @RequirePermissions('icon:manage')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 2 * 1024 * 1024, files: 1 },
    }),
  )
  upload(@CurrentUser() actor: AuthUser, @UploadedFile() file?: Express.Multer.File) {
    return this.icons.upload(
      actor,
      file ? { originalName: file.originalname, buffer: file.buffer, size: file.size } : undefined,
    );
  }

  @Get(':id/content')
  @RequirePermissions('icon:read')
  async content(@Param('id') id: string, @Res() response: Response) {
    const result = await this.icons.content(id);
    response.setHeader('Content-Type', result.mimeType);
    response.setHeader('Cache-Control', 'private, max-age=300');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.send(result.buffer);
  }

  @Delete(':id')
  @RequirePermissions('icon:manage')
  remove(@CurrentUser() actor: AuthUser, @Param('id') id: string) {
    return this.icons.remove(actor, id);
  }
}
