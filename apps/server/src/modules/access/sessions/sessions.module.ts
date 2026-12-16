import { Module } from '@nestjs/common';
import { AuthModule } from '../../../core/auth/auth.module';
import { AuditModule } from '../../operations/audit/audit.module';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [SessionsController],
  providers: [SessionsService],
})
export class SessionsModule {}
