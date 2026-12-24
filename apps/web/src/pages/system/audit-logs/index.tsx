import { useListQuery } from '@/hooks/use-list-query';
import { keys } from '@/app/query-keys';
import { useState } from 'react';
import { Alert, Badge, Button, Select, Table, Text, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconDownload, IconExternalLink, IconSearch } from '@tabler/icons-react';
import {
  PagePagination,
  PageToolbar,
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  TableRegion,
} from '@/components/common/ui';
import { AuditDetailDrawer, statusColors } from './AuditDetailDrawer';
import { useCan } from '@/hooks/use-me';
import { getErrorMessage } from '@workspace/api-client';
import { exportAuditLogs, listAuditLogs } from '@/api';
import { formatAuditAction, formatAuditStatus } from '@/utils/audit-labels';
import { formatDateTime } from '@/utils/format';

export function AuditLogsPage() {
  const can = useCan();
  const {
    query,
    page,
    setPage,
    searchInput,
    setSearchInput,
    filters: { status },
    changeFilters,
  } = useListQuery({
    key: keys.audit,
    initialFilters: { status: null as string | null },
    load: ({ page, search, filters }, signal) =>
      listAuditLogs(
        { page, search: search || undefined, pageSize: 15, status: filters.status ?? undefined },
        signal,
      ),
  });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const exportCsv = async () => {
    setExporting(true);
    try {
      await exportAuditLogs({ search: searchInput, status });
      notifications.show({
        title: '导出已开始',
        message: 'CSV 文件已下载（最多 5000 行）',
        color: 'green',
      });
    } catch (error) {
      notifications.show({ title: '导出失败', message: getErrorMessage(error), color: 'red' });
    } finally {
      setExporting(false);
    }
  };

  return (
    <PageContainer size="wide">
      <PageHeader
        title="审计日志"
        description="记录业务操作、安全事件、资源授权与系统设置变更。快照经过字段白名单与敏感键过滤，不保存密码、token 或解密后的凭据。"
        actions={
          can('audit:export') ? (
            <Button
              variant="default"
              leftSection={<IconDownload size={16} />}
              loading={exporting}
              onClick={() => void exportCsv()}
            >
              导出 CSV
            </Button>
          ) : undefined
        }
      />
      <Alert variant="light" color="gray" mb="md" className="shrink-0">
        <Text size="xs">
          审计日志只读，不提供修改或删除接口。导出操作本身也会被记录。查询会按权限与过滤条件在服务端执行。
        </Text>
      </Alert>
      <PageToolbar>
        <TextInput
          aria-label="搜索操作、操作人、资源或请求 ID"
          placeholder="搜索操作、操作人、资源或请求 ID"
          leftSection={<IconSearch size={16} />}
          value={searchInput}
          onChange={(event) => setSearchInput(event.currentTarget.value)}
          w={{ base: '100%', sm: 340 }}
        />
        <Select
          aria-label="全部结果"
          placeholder="全部结果"
          clearable
          data={[
            { value: 'SUCCESS', label: '成功' },
            { value: 'FAILURE', label: '失败' },
            { value: 'DENIED', label: '拒绝' },
          ]}
          value={status}
          onChange={(value) => changeFilters({ status: value })}
          w={140}
        />
        <div className="flex-1" />
        {query.data ? (
          <Text size="xs" c="dimmed">
            共 {query.data.pagination.total} 条记录
          </Text>
        ) : null}
      </PageToolbar>
      {query.isPending ? (
        <LoadingState label="正在加载审计日志…" />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.items.length === 0 ? (
        <EmptyState
          title="没有符合条件的审计日志"
          description="业务操作、登录与权限变更后会自动出现记录。"
        />
      ) : (
        <TableRegion page={page}>
          <Table miw={960} fz="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>时间</Table.Th>
                <Table.Th>操作人</Table.Th>
                <Table.Th>操作</Table.Th>
                <Table.Th>资源</Table.Th>
                <Table.Th>结果</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {query.data.items.map((log) => (
                <Table.Tr
                  key={log.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedId(log.id)}
                >
                  <Table.Td className="whitespace-nowrap">{formatDateTime(log.createdAt)}</Table.Td>
                  <Table.Td>
                    <Text size="xs">{log.actorName ?? '系统'}</Text>
                    <Text size="xs" c="dimmed">
                      {log.actorType}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="xs" ff="monospace">
                      {formatAuditAction(log.action)}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="xs">{log.resourceName ?? '—'}</Text>
                    <Text size="xs" c="dimmed">
                      {log.resourceType}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Badge size="xs" variant="light" color={statusColors[log.status] ?? 'gray'}>
                      {formatAuditStatus(log.status)}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <IconExternalLink size={14} />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </TableRegion>
      )}
      {query.data && query.data.pagination.totalPages > 1 ? (
        <PagePagination total={query.data.pagination.totalPages} value={page} onChange={setPage} />
      ) : null}

      <AuditDetailDrawer selectedId={selectedId} onClose={() => setSelectedId(null)} />
    </PageContainer>
  );
}
