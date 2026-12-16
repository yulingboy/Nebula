import { useState } from 'react';
import {
  ActionIcon,
  Button,
  Center,
  Divider,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { IconTrash } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getErrorMessage } from '@workspace/api-client';
import {
  createCategory as createCategoryRequest,
  deleteCategory as deleteCategoryRequest,
  listCategories,
} from '@/api';
import type { CategoryItem } from '@/lib/types';

export function CategoriesModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: listCategories,
  });
  const createCategory = useMutation({
    mutationFn: () => createCategoryRequest(name.trim()),
    onSuccess: async () => {
      setName('');
      await queryClient.invalidateQueries({ queryKey: ['categories'] });
      notifications.show({ title: '分类已创建', message: '操作已完成', color: 'green' });
    },
    onError: (error) =>
      notifications.show({ title: '创建失败', message: getErrorMessage(error), color: 'red' }),
  });
  const deleteCategory = useMutation({
    mutationFn: (category: CategoryItem) => deleteCategoryRequest(category.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['categories'] });
      notifications.show({ title: '分类已删除', message: '操作已完成', color: 'green' });
    },
    onError: (error) =>
      notifications.show({ title: '删除失败', message: getErrorMessage(error), color: 'red' }),
  });

  return (
    <Modal opened onClose={onClose} title="管理应用分类" centered>
      <Stack>
        <Group align="flex-end" wrap="nowrap">
          <TextInput
            label="新分类名称"
            placeholder="例如：基础设施"
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            className="flex-1"
            maxLength={60}
          />
          <Button
            loading={createCategory.isPending}
            disabled={!name.trim()}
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
                  loading={deleteCategory.isPending && deleteCategory.variables?.id === category.id}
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
  );
}
