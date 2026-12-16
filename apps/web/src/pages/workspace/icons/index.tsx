import { useRef, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Button,
  Center,
  Group,
  Paper,
  SimpleGrid,
  Text,
  TextInput,
  Tooltip,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconInfoCircle, IconPhoto, IconSearch, IconTrash, IconUpload } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
} from '@/components/common/ui';
import { useCan } from '@/hooks/use-me';
import { api, getErrorMessage } from '@workspace/api-client';
import { formatBytes, formatDate } from '@/lib/format';
import type { Paginated } from '@/lib/types';

interface IconAsset {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  createdAt: string;
  url: string;
}

interface IconsResponse extends Paginated<IconAsset> {
  limits: { maxBytes: number; allowedMimeTypes: string[] };
  notice: string;
}

export function IconsPage() {
  const can = useCan();
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [searchInput, setSearchInput] = useState('');
  const [search] = useDebouncedValue(searchInput, 300);
  const query = useQuery({
    queryKey: ['icons', { search }],
    queryFn: () =>
      api.get<IconsResponse>('/icons', { page: 1, pageSize: 100, search: search || undefined }),
  });

  const upload = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return api.post<IconAsset>('/icons', formData);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['icons'] });
      notifications.show({ title: '图标已上传', message: '操作已完成', color: 'green' });
    },
    onError: (error) =>
      notifications.show({ title: '上传失败', message: getErrorMessage(error), color: 'red' }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.delete(`/icons/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['icons'] });
      notifications.show({ title: '图标已删除', message: '操作已完成', color: 'green' });
    },
    onError: (error) =>
      notifications.show({ title: '删除失败', message: getErrorMessage(error), color: 'red' }),
  });

  const selectFile = (file: File | undefined) => {
    if (!file) return;
    upload.mutate(file);
  };

  return (
    <PageContainer size="wide">
      <PageHeader
        title="图标管理"
        description="上传自定义图标文件到本地受控存储，并通过需要认证与权限的 API 读取。不会将私有媒体直接暴露为公开静态目录。"
        actions={
          can('icon:manage') ? (
            <>
              <input
                ref={inputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                hidden
                onChange={(event) => {
                  selectFile(event.currentTarget.files?.[0]);
                  event.currentTarget.value = '';
                }}
              />
              <Button
                leftSection={<IconUpload size={16} />}
                loading={upload.isPending}
                onClick={() => inputRef.current?.click()}
              >
                上传图标
              </Button>
            </>
          ) : undefined
        }
      />

      <Alert
        variant="light"
        color="gray"
        icon={<IconInfoCircle size={17} />}
        mb="md"
        className="shrink-0"
      >
        <Text size="xs">
          仅接受真实内容为 PNG、JPEG、WebP 或 GIF 的图片，最大 2 MB；出于安全考虑拒绝 SVG。
          图标文件保存在 <code>MEDIA_STORAGE_PATH</code>，元数据保存在 PostgreSQL。
        </Text>
      </Alert>

      <TextInput
        placeholder="按原始文件名搜索"
        leftSection={<IconSearch size={16} />}
        value={searchInput}
        onChange={(event) => setSearchInput(event.currentTarget.value)}
        maw={320}
        mb="md"
        className="shrink-0"
      />

      <ScrollRegion className="pr-1">
        {query.isPending ? (
          <LoadingState label="正在加载图标…" />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => void query.refetch()} />
        ) : query.data.items.length === 0 ? (
          <EmptyState
            icon={<IconPhoto size={22} />}
            title={search ? '没有匹配的图标' : '还没有自定义图标'}
            description={
              search ? '尝试更换搜索词。' : '上传一个小图标作为资源素材，随后可在应用中引用。'
            }
            action={
              can('icon:manage') && !search ? (
                <Button
                  size="xs"
                  leftSection={<IconUpload size={14} />}
                  onClick={() => inputRef.current?.click()}
                >
                  上传图标
                </Button>
              ) : undefined
            }
          />
        ) : (
          <SimpleGrid cols={{ base: 2, sm: 3, md: 4, lg: 5 }} spacing="md">
            {query.data.items.map((asset) => (
              <Paper key={asset.id} p="md">
                <Center
                  h={96}
                  mb="sm"
                  className="overflow-hidden rounded-md"
                  style={{ background: 'var(--mantine-color-default-hover)' }}
                >
                  <img
                    src={asset.url}
                    alt={asset.originalName}
                    loading="lazy"
                    className="max-h-[84px] max-w-full object-contain"
                  />
                </Center>
                <Group justify="space-between" wrap="nowrap" gap="xs">
                  <Tooltip label={asset.originalName}>
                    <Text size="xs" fw={500} truncate>
                      {asset.originalName}
                    </Text>
                  </Tooltip>
                  {can('icon:manage') ? (
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      size="sm"
                      aria-label={`删除 ${asset.originalName}`}
                      loading={remove.isPending && remove.variables === asset.id}
                      onClick={() =>
                        modals.openConfirmModal({
                          title: '删除图标',
                          centered: true,
                          children: (
                            <Text size="sm">
                              确定删除「{asset.originalName}」吗？引用它的应用会被解除图标引用。
                            </Text>
                          ),
                          labels: { confirm: '删除', cancel: '取消' },
                          confirmProps: { color: 'red' },
                          onConfirm: () => remove.mutate(asset.id),
                        })
                      }
                    >
                      <IconTrash size={14} />
                    </ActionIcon>
                  ) : null}
                </Group>
                <Text size="xs" c="dimmed" mt={4}>
                  {formatBytes(asset.size)} · {formatDate(asset.createdAt)}
                </Text>
              </Paper>
            ))}
          </SimpleGrid>
        )}
      </ScrollRegion>
    </PageContainer>
  );
}
