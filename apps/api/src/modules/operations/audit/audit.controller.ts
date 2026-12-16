import { Controller, Get, Param, Query, Res, ValidationPipe } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/require-permissions.decorator';
import type { AuthUser } from '../../../common/types/auth-user';
import { AuditService } from './audit.service';
import { AuditQueryDto } from './dto/audit-query.dto';

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replaceAll('"', '""').replace(/\r?\n/g, ' ')}"`;
}

@ApiTags('审计日志')
@Controller('v1/audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @RequirePermissions('audit:read')
  @ApiOperation({ summary: '查询审计日志' })
  list(@Query() query: AuditQueryDto) {
    return this.audit.list(query);
  }

  @Get('export')
  @RequirePermissions('audit:export')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: '导出审计日志 CSV（最多 5000 行）' })
  async export(
    @Query() query: AuditQueryDto,
    @CurrentUser() user: AuthUser,
    @Res() response: Response,
  ) {
    const rows = await this.audit.exportRows(query);
    const header = [
      'id',
      'createdAt',
      'actorName',
      'action',
      'resourceType',
      'resourceName',
      'status',
      'description',
      'requestId',
    ];
    const body = rows.map((row) =>
      [
        row.id,
        row.createdAt.toISOString(),
        row.actorName,
        row.action,
        row.resourceType,
        row.resourceName,
        row.status,
        row.description,
        row.requestId,
      ]
        .map(csvCell)
        .join(','),
    );
    const filename = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    await this.audit.record({
      actorId: user.id,
      action: 'audit.export',
      resourceType: 'AUDIT_LOG',
      status: 'SUCCESS',
      description: `导出 ${rows.length} 条审计日志`,
      metadata: { filters: query, rowCount: rows.length, filename },
    });
    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    response.send(`\uFEFF${[header.map(csvCell).join(','), ...body].join('\n')}\n`);
  }

  @Get(':id')
  @RequirePermissions('audit:read')
  @ApiOperation({ summary: '查询单条审计详情' })
  findOne(@Param('id') id: string) {
    return this.audit.findOne(id);
  }
}

// 保留给需要显式校验查询的调用者；默认全局 ValidationPipe 已覆盖。
export const auditQueryPipe = new ValidationPipe({ transform: true, whitelist: true });
