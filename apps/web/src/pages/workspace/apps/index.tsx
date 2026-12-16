import { useMemo, useState } from 'react';
import {
  Button,
  Center,
  Flex,
  Pagination,
  Paper,
  Select,
  Switch,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconApps, IconFolderPlus, IconPlus, IconSearch } from '@tabler/icons-react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppAccessModal } from './AppAccessModal';
import { AppFormModal } from './AppFormModal';
import { AppOwnerModal } from './AppOwnerModal';
import { CategoriesModal } from './CategoriesModal';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
} from '@/components/common/ui';
import { AppRow } from './AppRow';
import { useCan } from '@/hooks/use-me';
import { api, getErrorMessage } from '@workspace/api-client';
import type { AppItem, CategoriesResponse, Paginated } from '@/lib/types';

export function AppsPage() {
  const can = useCan();
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState('');
  const [search] = useDebouncedValue(searchInput, 300);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AppItem | null>(null);
  const [accessApp, setAccessApp] = useState<AppItem | null>(null);
  const [ownerApp, setOwnerApp] = useState<AppItem | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const listQuery = useQuery({
    queryKey: ['apps', { page, search, categoryId, favoritesOnly }],
    queryFn: () =>
      api.get<Paginated<AppItem>>('/apps', {
        page,
        pageSize: 12,
        search: search || undefined,
        categoryId: categoryId ?? undefined,
        favorite: favoritesOnly ? true : undefined,
      }),
    placeholderData: keepPreviousData,
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<CategoriesResponse>('/categories'),
  });

  const refreshApps = async () => {
    await queryClient.invalidateQueries({ queryKey: ['apps'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const favoriteMutation = useMutation({
    mutationFn: (app: AppItem) =>
      app.isFavorite
        ? api.delete(`/apps/${app.id}/favorite`)
        : api.post(`/apps/${app.id}/favorite`),
    onSuccess: refreshApps,
    onError: (error) =>
      notifications.show({ title: '操作失败', message: getErrorMessage(error), color: 'red' }),
  });

  const deleteApp = (app: AppItem) => {
    modals.openConfirmModal({
      title: '删除应用入口',
      centered: true,
      children: <Text size="sm">确定删除应用「{app.name}」吗？此操作不可撤销。</Text>,
      labels: { confirm: '删除应用', cancel: '取消' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await api.delete(`/apps/${app.id}`);
          await refreshApps();
          notifications.show({ title: '应用已删除', message: app.name, color: 'green' });
        } catch (error) {
          notifications.show({ title: '删除失败', message: getErrorMessage(error), color: 'red' });
        }
      },
    });
  };

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (app: AppItem) => {
    setEditing(app);
    setFormOpen(true);
  };

  const categoryData = useMemo(
    () =>
      (categoriesQuery.data?.items ?? []).map((category) => ({
        value: category.id,
        label: category.name,
      })),
    [categoriesQuery.data],
  );
  const categoryMap = new Map(
    (categoriesQuery.data?.items ?? []).map((category) => [category.id, category]),
  );
  const items = listQuery.data?.items ?? [];

  return (
    <PageContainer size="wide">
      <PageHeader
        title="应用管理"
        description="统一维护常用应用入口。只显示你有权访问的应用；群组授权决定具体资源可见性。"
        actions={
          <>
            {can('app:manage-all') ? (
              <Button
                variant="default"
                leftSection={<IconFolderPlus size={16} />}
                onClick={() => setCategoriesOpen(true)}
              >
                管理分类
              </Button>
            ) : null}
            {can('app:create') ? (
              <Button leftSection={<IconPlus size={16} />} onClick={openCreate}>
                新建应用
              </Button>
            ) : null}
          </>
        }
      />

      <Flex gap="sm" mb="md" wrap="wrap" align="center" className="shrink-0">
        <TextInput
          placeholder="搜索名称、描述或 URL"
          leftSection={<IconSearch size={16} />}
          value={searchInput}
          onChange={(event) => {
            setSearchInput(event.currentTarget.value);
            setPage(1);
          }}
          w={{ base: '100%', sm: 280 }}
        />
        <Select
          placeholder="全部分类"
          data={categoryData}
          value={categoryId}
          onChange={(value) => {
            setCategoryId(value);
            setPage(1);
          }}
          clearable
          w={160}
        />
        <Switch
          label="仅收藏"
          checked={favoritesOnly}
          onChange={(event) => {
            setFavoritesOnly(event.currentTarget.checked);
            setPage(1);
          }}
        />
        <div className="flex-1" />
        {listQuery.data ? (
          <Text size="xs" c="dimmed">
            共 {listQuery.data.pagination.total} 个应用
          </Text>
        ) : null}
      </Flex>

      <ScrollRegion className="pr-1">
        {listQuery.isPending ? (
          <LoadingState label="正在加载应用…" />
        ) : listQuery.isError ? (
          <ErrorState error={listQuery.error} onRetry={() => void listQuery.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<IconApps size={22} />}
            title={search || categoryId || favoritesOnly ? '没有符合条件的应用' : '还没有应用入口'}
            description={
              search || categoryId || favoritesOnly
                ? '尝试调整搜索词或筛选条件。'
                : '添加一个常用服务，它会出现在仪表盘快捷入口中。'
            }
            action={
              can('app:create') && !search && !categoryId && !favoritesOnly ? (
                <Button leftSection={<IconPlus size={15} />} onClick={openCreate}>
                  新建应用
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Paper>
            {items.map((app, index) => (
              <AppRow
                key={app.id}
                app={app}
                index={index}
                category={
                  app.category ?? (app.categoryId ? categoryMap.get(app.categoryId) : undefined)
                }
                favoriteBusy={
                  favoriteMutation.isPending && favoriteMutation.variables?.id === app.id
                }
                onFavorite={() => favoriteMutation.mutate(app)}
                onEdit={() => openEdit(app)}
                onAccess={() => setAccessApp(app)}
                onTransferOwner={can('app:manage-all') ? () => setOwnerApp(app) : undefined}
                onDelete={() => deleteApp(app)}
              />
            ))}
          </Paper>
        )}
      </ScrollRegion>

      {listQuery.data && listQuery.data.pagination.totalPages > 1 ? (
        <Center mt="sm" className="shrink-0">
          <Pagination
            total={listQuery.data.pagination.totalPages}
            value={page}
            onChange={setPage}
            size="sm"
          />
        </Center>
      ) : null}

      {formOpen ? (
        <AppFormModal
          editing={editing}
          categories={categoriesQuery.data?.items ?? []}
          defaultCategoryId={categoryId}
          onClose={() => setFormOpen(false)}
          onSaved={() => setFormOpen(false)}
        />
      ) : null}

      {categoriesOpen ? <CategoriesModal onClose={() => setCategoriesOpen(false)} /> : null}

      {accessApp ? <AppAccessModal app={accessApp} onClose={() => setAccessApp(null)} /> : null}
      {ownerApp ? <AppOwnerModal app={ownerApp} onClose={() => setOwnerApp(null)} /> : null}
    </PageContainer>
  );
}
