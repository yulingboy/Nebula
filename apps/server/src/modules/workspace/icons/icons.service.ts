import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { basename, resolve, sep } from 'node:path';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PinoLogger } from 'nestjs-pino';
import { getPagination } from '../../../common/dto/pagination.dto';
import type { AuthUser } from '../../../common/types/auth-user';
import { PrismaService } from '../../../core/database/prisma.service';
import { AuditService } from '../../operations/audit/audit.service';
import type { IconQueryDto } from './dto/icons.dto';

const MAX_ICON_BYTES = 2 * 1024 * 1024;

function detectImageType(buffer: Buffer): { mimeType: string; extension: string } | null {
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return { mimeType: 'image/png', extension: 'png' };
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: 'webp' };
  }
  const head = buffer.subarray(0, 6).toString('ascii');
  if (head === 'GIF87a' || head === 'GIF89a') {
    return { mimeType: 'image/gif', extension: 'gif' };
  }
  return null;
}

@Injectable()
export class IconsService {
  private readonly baseDir: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly logger: PinoLogger,
    config: ConfigService,
  ) {
    this.logger.setContext(IconsService.name);
    this.baseDir = resolve(config.get<string>('MEDIA_STORAGE_PATH') ?? './data/media');
  }

  private serialize(asset: {
    id: string;
    originalName: string;
    mimeType: string;
    size: number;
    width: number | null;
    height: number | null;
    createdAt: Date;
  }) {
    return {
      id: asset.id,
      originalName: asset.originalName,
      mimeType: asset.mimeType,
      size: asset.size,
      width: asset.width,
      height: asset.height,
      createdAt: asset.createdAt,
      url: `/api/v1/icons/${asset.id}/content`,
    };
  }

  async list(query: IconQueryDto) {
    const where = query.search
      ? { originalName: { contains: query.search, mode: 'insensitive' as const } }
      : {};
    const [items, total] = await Promise.all([
      this.prisma.db.mediaAsset.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        select: {
          id: true,
          originalName: true,
          mimeType: true,
          size: true,
          width: true,
          height: true,
          createdAt: true,
        },
      }),
      this.prisma.db.mediaAsset.count({ where }),
    ]);
    return {
      items: items.map((item) => this.serialize(item)),
      pagination: getPagination(query.page, query.pageSize, total),
      limits: {
        maxBytes: MAX_ICON_BYTES,
        allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
      },
      notice: '出于安全考虑，首版不接受 SVG 上传。',
    };
  }

  async upload(
    actor: AuthUser,
    file: { originalName: string; buffer: Buffer; size: number } | undefined,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'FILE_REQUIRED',
        message: '请选择要上传的图标文件',
      });
    }
    if (file.size > MAX_ICON_BYTES || file.buffer.length > MAX_ICON_BYTES) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'FILE_TOO_LARGE',
        message: '图标文件不能超过 2 MB',
      });
    }
    const detected = detectImageType(file.buffer);
    if (!detected) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_IMAGE_TYPE',
        message: '仅支持真实内容为 PNG、JPEG、WebP 或 GIF 的图片，不接受 SVG',
      });
    }
    const id = randomUUID();
    const storageKey = `${id}.${detected.extension}`;
    const target = resolve(this.baseDir, storageKey);
    if (!target.startsWith(resolve(this.baseDir) + sep)) {
      throw new BadRequestException({ code: 'INVALID_STORAGE_KEY', message: '非法的存储路径' });
    }
    await mkdir(this.baseDir, { recursive: true });
    await writeFile(target, file.buffer, { flag: 'wx' });
    const originalName = basename(file.originalName).slice(0, 200) || `icon.${detected.extension}`;
    try {
      const asset = await this.prisma.db.$transaction(async (tx) => {
        const created = await tx.mediaAsset.create({
          data: {
            id,
            storageKey,
            mimeType: detected.mimeType,
            size: file.buffer.length,
            originalName,
            uploadedById: actor.id,
          },
        });
        await this.audit.record(
          {
            actorId: actor.id,
            actorName: actor.name,
            action: 'icon.upload',
            resourceType: 'MEDIA_ASSET',
            resourceId: created.id,
            resourceName: originalName,
            status: 'SUCCESS',
            description: '上传自定义图标',
            after: { mimeType: created.mimeType, size: created.size },
          },
          tx,
        );
        return created;
      });
      return this.serialize(asset);
    } catch (error) {
      await unlink(target).catch(() => undefined);
      throw error;
    }
  }

  async content(id: string) {
    const asset = await this.prisma.db.mediaAsset.findUnique({ where: { id } });
    if (!asset) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'ICON_NOT_FOUND',
        message: '图标不存在',
      });
    }
    const target = resolve(this.baseDir, asset.storageKey);
    if (!target.startsWith(resolve(this.baseDir) + sep)) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'ICON_NOT_FOUND',
        message: '图标不存在',
      });
    }
    try {
      const buffer = await readFile(target);
      return { buffer, mimeType: asset.mimeType };
    } catch {
      throw new NotFoundException({
        statusCode: 404,
        code: 'ICON_FILE_MISSING',
        message: '图标文件已缺失',
      });
    }
  }

  async remove(actor: AuthUser, id: string) {
    const asset = await this.prisma.db.mediaAsset.findUnique({ where: { id } });
    if (!asset) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'ICON_NOT_FOUND',
        message: '图标不存在',
      });
    }
    await this.prisma.db.$transaction(async (tx) => {
      await tx.mediaAsset.delete({ where: { id } });
      await this.audit.record(
        {
          actorId: actor.id,
          actorName: actor.name,
          action: 'icon.delete',
          resourceType: 'MEDIA_ASSET',
          resourceId: id,
          resourceName: asset.originalName,
          status: 'SUCCESS',
          description: '删除自定义图标',
          before: { mimeType: asset.mimeType, size: asset.size },
        },
        tx,
      );
    });
    const target = resolve(this.baseDir, asset.storageKey);
    if (target.startsWith(resolve(this.baseDir) + sep)) {
      await unlink(target).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') this.logger.warn({ err: error, id }, '删除图标文件失败');
      });
    }
    return { success: true };
  }
}
