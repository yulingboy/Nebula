import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from 'better-auth/crypto';
import {
  ALL_PERMISSION_IDS,
  DEFAULT_MEMBER_PERMISSIONS,
  SYSTEM_GROUPS,
  SYSTEM_GROUP_KEYS,
} from '@workspace/permissions';
import { randomInt, randomUUID } from 'node:crypto';
import { DEFAULT_AVATAR_PATHS } from '@workspace/contracts';
import { PrismaClient } from '../../generated/client/client';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL 未设置，无法执行种子初始化');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

function initialAdminConfig() {
  const email = (process.env.INITIAL_ADMIN_EMAIL ?? 'admin@workspace.local').trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD ?? '123456';
  const name = (process.env.INITIAL_ADMIN_NAME ?? '系统管理员').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('INITIAL_ADMIN_EMAIL 必须是有效邮箱地址');
  }
  if (!password) throw new Error('INITIAL_ADMIN_PASSWORD 不能为空');
  if (!name) throw new Error('INITIAL_ADMIN_NAME 不能为空');
  return { email, password, name };
}

async function main() {
  const admin = initialAdminConfig();
  let createdInitialAdmin: string | null = null;

  await prisma.$transaction(async (tx) => {
    for (const group of SYSTEM_GROUPS) {
      await tx.group.upsert({
        where: { systemKey: group.systemKey },
        update: { description: group.description, color: group.color },
        create: {
          name: group.name,
          systemKey: group.systemKey,
          description: group.description,
          color: group.color,
          type: 'SYSTEM',
        },
      });
    }

    const administrators = await tx.group.findUniqueOrThrow({
      where: { systemKey: SYSTEM_GROUP_KEYS.administrators },
    });
    const members = await tx.group.findUniqueOrThrow({
      where: { systemKey: SYSTEM_GROUP_KEYS.members },
    });
    const appPermissionPoints = await tx.appPermissionPoint.findMany({
      select: { id: true },
    });
    const allPermissionIds = [...ALL_PERMISSION_IDS, ...appPermissionPoints.map((item) => item.id)];

    await tx.groupPermission.createMany({
      data: allPermissionIds.map((permission) => ({
        groupId: administrators.id,
        permission,
      })),
      skipDuplicates: true,
    });

    await tx.groupPermission.createMany({
      data: DEFAULT_MEMBER_PERMISSIONS.map((permission) => ({
        groupId: members.id,
        permission,
      })),
      skipDuplicates: true,
    });
    // 权限目录中已移除的旧权限在 seed 时一并清理。
    await tx.groupPermission.deleteMany({
      where: { permission: { notIn: allPermissionIds } },
    });
    // 新增权限后失效已有的权限缓存。
    await tx.user.updateMany({ data: { permissionVersion: { increment: 1 } } });

    // 仅当数据库里还没有任何用户时创建初始管理员；已有用户时，
    // 重复执行 seed 不会重置密码，也不会在真实部署里注入默认凭据。
    if ((await tx.user.count()) === 0) {
      const userId = randomUUID();
      const passwordHash = await hashPassword(admin.password);
      await tx.user.create({
        data: {
          id: userId,
          name: admin.name,
          email: admin.email,
          image:
            DEFAULT_AVATAR_PATHS[randomInt(DEFAULT_AVATAR_PATHS.length)] ?? DEFAULT_AVATAR_PATHS[0],
          emailVerified: true,
          accounts: {
            create: {
              accountId: userId,
              providerId: 'credential',
              password: passwordHash,
            },
          },
          preference: { create: {} },
          groupMemberships: { create: { groupId: administrators.id } },
        },
      });
      const settingValue = {
        initializedAt: new Date().toISOString(),
        administratorId: userId,
        seeded: true,
      };
      await tx.systemSetting.upsert({
        where: { key: 'setup.initialized' },
        update: { value: settingValue, updatedBy: userId },
        create: {
          key: 'setup.initialized',
          value: settingValue,
          updatedBy: userId,
        },
      });
      createdInitialAdmin = admin.email;
    }
  });

  console.log('系统群组与默认权限已准备完成');
  if (createdInitialAdmin) {
    const hint =
      admin.email === 'admin@workspace.local' && admin.password === '123456'
        ? '账号 admin，密码 123456，请登录后尽快修改'
        : `登录邮箱：${admin.email}`;
    console.log(`已创建初始管理员：${createdInitialAdmin}（${hint}）`);
  } else {
    console.log('已存在用户，跳过初始管理员创建（不会重置已有密码）');
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
