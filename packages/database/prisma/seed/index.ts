import { PrismaPg } from '@prisma/adapter-pg';
import {
  ALL_PERMISSION_IDS,
  DEFAULT_MEMBER_PERMISSIONS,
  SYSTEM_GROUPS,
  SYSTEM_GROUP_KEYS,
} from '@workspace/permissions';
import { PrismaClient } from '../../generated/client/client';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL 未设置，无法执行种子初始化');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

async function main() {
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

    await tx.groupPermission.createMany({
      data: ALL_PERMISSION_IDS.map((permission) => ({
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
  });

  console.log('系统群组与默认权限已准备完成');
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
