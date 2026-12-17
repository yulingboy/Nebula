import { Badge, Paper, Stack, Text, ThemeIcon } from '@mantine/core';
import { IconClipboardList } from '@tabler/icons-react';
import { Link } from 'react-router';
import { EmptyState, ScrollRegion, SectionTitle } from '@/components/common/ui';
import { formatAuditAction, formatAuditStatus } from '@/utils/audit-labels';
import { formatRelative } from '@/utils/format';
import type { AuditSummary } from '@/types';

export function RecentActivitySection({ items }: { items: AuditSummary[] }) {
  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <SectionTitle
        title="最近动态"
        extra={
          <Link to="/admin/audit-logs" className="text-sm text-[var(--mantine-color-dimmed)]">
            查看全部
          </Link>
        }
      />
      {items.length === 0 ? (
        <EmptyState icon={<IconClipboardList size={22} />} title="还没有审计记录" />
      ) : (
        <ScrollRegion className="pr-1">
          <Paper>
            <Stack gap={0}>
              {items.map((item, index) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 px-4 py-3"
                  style={{
                    borderTop: index === 0 ? undefined : '1px solid var(--ws-border)',
                  }}
                >
                  <ThemeIcon
                    size={28}
                    variant="light"
                    color={item.status === 'SUCCESS' ? 'gray' : 'red'}
                    radius="xl"
                  >
                    <IconClipboardList size={14} />
                  </ThemeIcon>
                  <div className="min-w-0 flex-1">
                    <Text size="sm" fw={500} truncate>
                      {formatAuditAction(item.action)}
                      <Text span c="dimmed" fw={400}>
                        {' '}
                        · {item.resourceName ?? '—'}
                      </Text>
                    </Text>
                    <Text size="xs" c="dimmed">
                      {item.actorName ?? '系统'} · {formatRelative(item.createdAt)}
                    </Text>
                  </div>
                  <Badge
                    size="xs"
                    color={item.status === 'SUCCESS' ? 'green' : 'red'}
                    variant="light"
                  >
                    {formatAuditStatus(item.status)}
                  </Badge>
                </div>
              ))}
            </Stack>
          </Paper>
        </ScrollRegion>
      )}
    </section>
  );
}
