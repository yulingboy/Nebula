import { Module } from '@nestjs/common';
import { AuditModule } from '../../operations/audit/audit.module';
import { IconsController } from './icons.controller';
import { IconsService } from './icons.service';

@Module({
  imports: [AuditModule],
  controllers: [IconsController],
  providers: [IconsService],
})
export class IconsModule {}
