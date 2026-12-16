import { Module } from '@nestjs/common';
import { GroupsModule } from './groups/groups.module';
import { PermissionsModule } from './permissions/permissions.module';
import { SessionsModule } from './sessions/sessions.module';
import { SetupModule } from './setup/setup.module';
import { UsersModule } from './users/users.module';

/** 访问控制域：账号、群组、权限、会话与受保护初始化。 */
@Module({
  imports: [UsersModule, GroupsModule, PermissionsModule, SessionsModule, SetupModule],
})
export class AccessModule {}
