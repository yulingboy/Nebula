import { Module } from '@nestjs/common';
import { AuditModule } from '../../operations/audit/audit.module';
import { SettingsModule } from '../../operations/settings/settings.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [AuditModule, SettingsModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
