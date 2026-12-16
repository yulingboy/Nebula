import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@workspace/database';
import { randomBytes } from 'node:crypto';
import { getPagination } from '../../../common/dto/pagination.dto';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuthorizationService } from '../../../core/authorization/authorization.service';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import {
  boardInclude,
  boardNotFound,
  getBoardAccess,
  serializeBoard,
  serializeBoardDetail,
} from './board.shared';
import type { BoardQueryDto, CreateBoardDto, UpdateBoardDto } from './dto/boards.dto';

function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

@Injectable()
export class BoardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
  ) {}

  async list(userId: string, query: BoardQueryDto) {
    const effective = await this.authorization.getEffectivePermissions(userId);
    const manageAll = effective.has('board:manage-all');
    const groupIds = await this.authorization.getUserGroupIds(userId);
    const where: Prisma.BoardWhereInput = {};
    if (!manageAll) {
      where.OR = [
        { ownerId: userId },
        { visibility: 'PUBLIC' },
        { groupAccess: { some: { groupId: { in: groupIds } } } },
      ];
    }
    if (query.search) {
      where.AND = [
        {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
            { slug: { contains: query.search, mode: 'insensitive' } },
          ],
        },
      ];
    }
    const [boards, total] = await Promise.all([
      this.prisma.db.board.findMany({
        where,
        include: boardInclude(),
        orderBy: { updatedAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.db.board.count({ where }),
    ]);
    const items = await Promise.all(
      boards.map(async (board) =>
        serializeBoard(board, await getBoardAccess(this.authorization, userId, board)),
      ),
    );
    return { items, pagination: getPagination(query.page, query.pageSize, total) };
  }

  private async findAccessible(userId: string, id: string) {
    const board = await this.prisma.db.board.findUnique({
      where: { id },
      include: boardInclude(),
    });
    if (!board) throw boardNotFound();
    const access = await getBoardAccess(this.authorization, userId, board);
    if (!access.canView) throw boardNotFound();
    return { board, access };
  }

  async findOne(userId: string, id: string) {
    const { board, access } = await this.findAccessible(userId, id);
    return serializeBoardDetail(board, access);
  }

  private async uniqueSlug(
    tx: Prisma.TransactionClient | typeof this.prisma.db,
    requested: string | undefined,
    name: string,
    ignoreId?: string,
  ): Promise<string> {
    const base = requested ?? (slugify(name) || 'board');
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const candidate = attempt === 0 ? base : `${base}-${randomBytes(2).toString('hex')}`;
      const conflict = await tx.board.findFirst({
        where: { slug: candidate, ...(ignoreId ? { id: { not: ignoreId } } : {}) },
      });
      if (!conflict) return candidate;
      if (requested) {
        throw new ConflictException({
          statusCode: 409,
          code: 'BOARD_SLUG_TAKEN',
          message: '看板 slug 已被使用',
        });
      }
    }
    throw new ConflictException({
      statusCode: 409,
      code: 'BOARD_SLUG_TAKEN',
      message: '无法生成唯一看板 slug',
    });
  }

  async create(actor: AuthUser, input: CreateBoardDto) {
    return this.prisma.db.$transaction(async (tx) => {
      const slug = await this.uniqueSlug(tx, input.slug, input.name);
      const board = await tx.board.create({
        data: {
          name: input.name.trim(),
          description: input.description?.trim() || null,
          slug,
          visibility: input.visibility ?? 'PRIVATE',
          ownerId: actor.id,
        },
        include: boardInclude(),
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'board.create',
          resourceType: 'BOARD',
          resourceId: board.id,
          resourceName: board.name,
          status: 'SUCCESS',
          description: '创建看板',
          after: { name: board.name, slug: board.slug, visibility: board.visibility },
        },
        tx,
      );
      return serializeBoardDetail(board, await getBoardAccess(this.authorization, actor.id, board));
    });
  }

  async update(actor: AuthUser, id: string, input: UpdateBoardDto) {
    return this.prisma.db.$transaction(async (tx) => {
      const board = await tx.board.findUnique({ where: { id }, include: boardInclude() });
      if (!board) throw boardNotFound();
      const access = await getBoardAccess(this.authorization, actor.id, board);
      if (!access.canView) throw boardNotFound();
      if (!access.canEdit) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '需要看板 EDIT 或 MANAGE 权限',
        });
      }
      if (input.visibility !== undefined && !access.canManage) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '修改公开状态需要看板 MANAGE 权限',
        });
      }
      const slug =
        input.slug !== undefined || input.name !== undefined
          ? await this.uniqueSlug(tx, input.slug, input.name ?? board.name, id)
          : undefined;
      const updated = await tx.board.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.description !== undefined
            ? { description: input.description.trim() || null }
            : {}),
          ...(slug !== undefined ? { slug } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
        },
        include: boardInclude(),
      });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'board.update',
          resourceType: 'BOARD',
          resourceId: id,
          resourceName: updated.name,
          status: 'SUCCESS',
          description: '修改看板信息',
          before: {
            name: board.name,
            description: board.description,
            slug: board.slug,
            visibility: board.visibility,
          },
          after: {
            name: updated.name,
            description: updated.description,
            slug: updated.slug,
            visibility: updated.visibility,
          },
        },
        tx,
      );
      return serializeBoardDetail(
        updated,
        await getBoardAccess(this.authorization, actor.id, updated),
      );
    });
  }

  async remove(actor: AuthUser, id: string) {
    return this.prisma.db.$transaction(async (tx) => {
      const board = await tx.board.findUnique({
        where: { id },
        include: { groupAccess: true },
      });
      if (!board) throw boardNotFound();
      const access = await getBoardAccess(this.authorization, actor.id, board);
      if (!access.canView) throw boardNotFound();
      if (!access.canManage) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'FORBIDDEN',
          message: '删除看板需要 MANAGE 权限',
        });
      }
      await tx.board.delete({ where: { id } });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'board.delete',
          resourceType: 'BOARD',
          resourceId: id,
          resourceName: board.name,
          status: 'SUCCESS',
          description: '删除看板及其布局与组件实例',
          before: { name: board.name, slug: board.slug },
        },
        tx,
      );
      return { success: true };
    });
  }
}
