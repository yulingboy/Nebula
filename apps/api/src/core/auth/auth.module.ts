import { Module } from '@nestjs/common';
import { AuditModule } from '../../modules/operations/audit/audit.module';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { OriginGuard } from './origin.guard';
import { PermissionsGuard } from './permissions.guard';

@Module({
  imports: [AuditModule],
  providers: [AuthService, AuthGuard, OriginGuard, PermissionsGuard],
  exports: [AuthService, AuthGuard, OriginGuard, PermissionsGuard],
})
export class AuthModule {}
