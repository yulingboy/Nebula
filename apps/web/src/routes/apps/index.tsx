import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Anchor,
  Badge,
  Button,
  Center,
  Divider,
  Flex,
  Group,
  Loader,
  Menu,
  Modal,
  Pagination,
  Paper,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useDebouncedValue } from '@mantine/hooks';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import {
  IconApps,
  IconDots,
  IconExternalLink,
  IconFolderPlus,
  IconPencil,
  IconPlus,
  IconSearch,
  IconShare,
  IconStar,
  IconStarFilled,
  IconTrash,
} from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AccessEditorModal } from '@/components/common/AccessEditorModal';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageContainer,
  PageHeader,
  ScrollRegion,
} from '@/components/ui';
import { useCan } from '@/hooks/use-me';
import { api, getErrorMessage } from '@/lib/api-client';
import { initials, safeExternalUrl } from '@/lib/format';
import type { AppItem, CategoriesResponse, CategoryItem, Paginated } from '@/lib/types';

type AppFormValues = {
  name: string;
  url: string;
  description: string;
  categoryId: string | null;
};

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
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  useEffect(() => setPage(1), [search, categoryId, favoritesOnly]);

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
  });
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<CategoriesResponse>('/categories'),
  });

  const form = useForm<AppFormValues>({
    initialValues: { name: '', url: '', description: '', categoryId: null },
    validate: {
      name: (value) => (value.trim().length >= 1 ? null : '请输入应用名称'),
      url: (value) => {
        try {
          const parsed = new URL(value);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:'
            ? null
            : '仅支持 http/https 地址';
        } catch {
          return '请输入完整 URL，例如 https://example.com';
        }
      },
    },
  });

  const refreshApps = async () => {
    await queryClient.invalidateQueries({ queryKey: ['apps'] });
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const saveApp = useMutation({
    mutationFn: (values: AppFormValues) => {
      const payload = {
        name: values.name.trim(),
        url: values.url.trim(),
        description: values.description.trim() || undefined,
        categoryId: values.categoryId ?? undefined,
      };
      return editing
        ? api.patch<AppItem>(`/apps/${editing.id}`, payload)
        : api.post<AppItem>('/apps', payload);
    },
    onSuccess: async () => {
      await refreshApps();
      setFormOpen(false);
      notifications.show({
        title: editing ? '应用已更新' : '应用已创建',
        message: editing ? '修改已保存' : '现在可以在仪表盘和看板中引用它',
        color: 'green',
      });
    },
    onError: (error) =>
      notifications.show({ title: '保存失败', message: getErrorMessage(error), color: 'red' }),
  });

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
      children: (
        <Text size="sm">
          确定删除应用「{app.name}」吗？此操作不可撤销。
          {app.widgetUsageCount > 0
            ? ` 当前有 ${app.widgetUsageCount} 个组件引用它，需先移除引用。`
            : ''}
        </Text>
      ),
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

  const createCategory = useMutation({
    mutationFn: () => api.post(`/categories`, { name: newCategoryName.trim() }),
    onSuccess: async () => {
      setNewCategoryName('');
      await queryClient.invalidateQueries({ queryKey: ['categories'] });
      notifications.show({ title: '分类已创建', message: '操作已完成', color: 'green' });
    },
    onError: (error) =>
      notifications.show({ title: '创建失败', message: getErrorMessage(error), color: 'red' }),
  });

  const deleteCategory = useMutation({
    mutationFn: (category: CategoryItem) => api.delete(`/categories/${category.id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['categories'] });
      notifications.show({ title: '分类已删除', message: '操作已完成', color: 'green' });
    },
    onError: (error) =>
      notifications.show({ title: '删除失败', message: getErrorMessage(error), color: 'red' }),
  });

  const openCreate = () => {
    setEditing(null);
    form.setValues({ name: '', url: '', description: '', categoryId: categoryId ?? null });
    form.clearErrors();
    setFormOpen(true);
  };
  const openEdit = (app: AppItem) => {
    setEditing(app);
    form.setValues({
      name: app.name,
      url: app.url,
      description: app.description ?? '',
      categoryId: app.categoryId ?? null,
    });
    form.clearErrors();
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
          onChange={(event) => setSearchInput(event.currentTarget.value)}
          w={{ base: '100%', sm: 280 }}
        />
        <Select
          placeholder="全部分类"
          data={categoryData}
          value={categoryId}
          onChange={setCategoryId}
          clearable
          w={160}
        />
        <Switch
          label="仅收藏"
          checked={favoritesOnly}
          onChange={(event) => setFavoritesOnly(event.currentTarget.checked)}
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
                : '添加一个常用服务，它会出现在仪表盘和可配置的看板中。'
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
            {items.map((app, index) => {
              const externalUrl = safeExternalUrl(app.url);
              const category =
                app.category ?? (app.categoryId ? categoryMap.get(app.categoryId) : undefined);
              return (
                <div
                  key={app.id}
                  className="flex flex-wrap items-center gap-3 px-4 py-3"
                  style={{ borderTop: index === 0 ? undefined : '1px solid var(--ws-border)' }}
                >
                  <ThemeIcon
                    size={40}
                    radius="md"
                    variant="light"
                    color={category?.color ?? 'brand'}
                  >
                    <span className="text-sm font-semibold">{initials(app.name)}</span>
                  </ThemeIcon>
                  <div className="min-w-[180px] flex-1">
                    <Group gap={6} wrap="nowrap">
                      <Text fw={600} size="sm" truncate>
                        {app.name}
                      </Text>
                      {category ? (
                        <Badge size="xs" variant="light" color={category.color ?? 'gray'}>
                          {category.name}
                        </Badge>
                      ) : null}
                    </Group>
                    <Text size="xs" c="dimmed" lineClamp={1}>
                      {app.description || app.url}
                    </Text>
                    <Anchor
                      href={externalUrl ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      size="xs"
                      c="dimmed"
                      className="mt-0.5 inline-flex items-center gap-1 hover:underline"
                    >
                      {app.url}
                      {externalUrl ? <IconExternalLink size={11} /> : null}
                    </Anchor>
                  </div>
                  <Group gap={4} wrap="nowrap">
                    <Tooltip label={app.isFavorite ? '取消收藏' : '收藏应用'}>
                      <ActionIcon
                        variant="subtle"
                        color={app.isFavorite ? 'yellow' : 'gray'}
                        loading={
                          favoriteMutation.isPending && favoriteMutation.variables?.id === app.id
                        }
                        onClick={() => favoriteMutation.mutate(app)}
                        aria-label={app.isFavorite ? '取消收藏' : '收藏应用'}
                      >
                        {app.isFavorite ? <IconStarFilled size={17} /> : <IconStar size={17} />}
                      </ActionIcon>
                    </Tooltip>
                    {externalUrl ? (
                      <Button
                        component="a"
                        href={externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        size="xs"
                        variant="default"
                        rightSection={<IconExternalLink size={13} />}
                      >
                        打开
                      </Button>
                    ) : null}
                    {app.canEdit ? (
                      <ActionIcon
                        variant="subtle"
                        color="gray"
                        onClick={() => openEdit(app)}
                        aria-label={`编辑 ${app.name}`}
                      >
                        <IconPencil size={16} />
                      </ActionIcon>
                    ) : null}
                    {app.canManage ? (
                      <Menu position="bottom-end" withinPortal>
                        <Menu.Target>
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            aria-label={`更多 ${app.name} 操作`}
                          >
                            <IconDots size={17} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item
                            leftSection={<IconShare size={15} />}
                            onClick={() => setAccessApp(app)}
                          >
                            群组授权
                          </Menu.Item>
                          <Menu.Item
                            color="red"
                            leftSection={<IconTrash size={15} />}
                            onClick={() => deleteApp(app)}
                          >
                            删除应用
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    ) : null}
                  </Group>
                </div>
              );
            })}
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

      <Modal
        opened={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? '编辑应用' : '新建应用'}
        centered
        size="lg"
      >
        <form onSubmit={form.onSubmit((values) => saveApp.mutate(values))}>
          <Stack>
            <TextInput
              label="应用名称"
              placeholder="例如：Portainer"
              required
              {...form.getInputProps('name')}
            />
            <TextInput
              label="访问地址"
              placeholder="https://service.example.com"
              description="仅支持 http/https 协议，会在新标签页打开"
              required
              {...form.getInputProps('url')}
            />
            <Textarea
              label="描述"
              placeholder="这个应用是做什么的？"
              minRows={2}
              {...form.getInputProps('description')}
            />
            <Select
              label="分类"
              placeholder="未分类"
              data={categoryData}
              clearable
              {...form.getInputProps('categoryId')}
            />
            {editing ? (
              <Text size="xs" c="dimmed">
                该应用当前被 {editing.widgetUsageCount} 个组件引用。
              </Text>
            ) : null}
            <Group justify="flex-end" mt="sm">
              <Button variant="subtle" color="gray" onClick={() => setFormOpen(false)}>
                取消
              </Button>
              <Button type="submit" loading={saveApp.isPending}>
                {editing ? '保存修改' : '创建应用'}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      <Modal
        opened={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        title="管理应用分类"
        centered
      >
        <Stack>
          <Group align="flex-end" wrap="nowrap">
            <TextInput
              label="新分类名称"
              placeholder="例如：基础设施"
              value={newCategoryName}
              onChange={(event) => setNewCategoryName(event.currentTarget.value)}
              className="flex-1"
              maxLength={60}
            />
            <Button
              loading={createCategory.isPending}
              disabled={!newCategoryName.trim()}
              onClick={() => createCategory.mutate()}
            >
              添加
            </Button>
          </Group>
          <Divider />
          {categoriesQuery.isPending ? (
            <Center py="md">
              <Loader size="sm" />
            </Center>
          ) : (categoriesQuery.data?.items.length ?? 0) === 0 ? (
            <Text c="dimmed" size="sm">
              还没有分类。
            </Text>
          ) : (
            <Stack gap="xs">
              {categoriesQuery.data?.items.map((category) => (
                <Group key={category.id} justify="space-between" wrap="nowrap">
                  <div>
                    <Text size="sm">{category.name}</Text>
                    <Text size="xs" c="dimmed">
                      {category.appCount} 个应用
                    </Text>
                  </div>
                  <ActionIcon
                    variant="subtle"
                    color="red"
                    aria-label={`删除分类 ${category.name}`}
                    loading={
                      deleteCategory.isPending && deleteCategory.variables?.id === category.id
                    }
                    onClick={() =>
                      modals.openConfirmModal({
                        title: '删除分类',
                        centered: true,
                        children: (
                          <Text size="sm">
                            确定删除分类「{category.name}」吗？分类下仍有应用时会被拒绝。
                          </Text>
                        ),
                        labels: { confirm: '删除', cancel: '取消' },
                        confirmProps: { color: 'red' },
                        onConfirm: () => deleteCategory.mutate(category),
                      })
                    }
                  >
                    <IconTrash size={15} />
                  </ActionIcon>
                </Group>
              ))}
            </Stack>
          )}
        </Stack>
      </Modal>

      {accessApp ? (
        <AccessEditorModal
          opened={Boolean(accessApp)}
          onClose={() => setAccessApp(null)}
          title="应用群组授权"
          resourceName={accessApp.name}
          grants={accessApp.access}
          onSave={async (grants) => {
            await api.put(`/apps/${accessApp.id}/access`, { grants });
            await refreshApps();
          }}
        />
      ) : null}
    </PageContainer>
  );
}
