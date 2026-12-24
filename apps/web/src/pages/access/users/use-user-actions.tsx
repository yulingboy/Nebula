import { Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { invalidateMembership } from '@/app/query-client';
import { deleteUser as deleteUserRequest, updateUser as updateUserRequest } from '@/api';
import type { UserItem } from '@/types';
export function useUserActions() {
  const queryClient = useQueryClient();
  const refresh = () => invalidateMembership(queryClient);
  const updateUser = useMutation({
    mutationFn: ({ id, disabled }: { id: string; disabled: boolean }) =>
      updateUserRequest(id, { disabled }),
    onSuccess: async (_data, variables) => {
      await refresh();
      notifications.show({
        title: variables.disabled ? '用户已禁用' : '用户已启用',
        message: variables.disabled ? '其全部会话已撤销' : '现在可以重新登录',
        color: 'green',
      });
    },
  });

  const deleteUser = (user: UserItem) => {
    modals.openConfirmModal({
      title: '删除用户',
      centered: true,
      children: (
        <Text size="sm">
          确定删除用户「{user.name}
          」吗？账号与会话将不可恢复地移除；仍拥有应用的用户会被拒绝删除。
        </Text>
      ),
      labels: { confirm: '删除用户', cancel: '取消' },
      confirmProps: { color: 'red' },
      onConfirm: async () => {
        try {
          await deleteUserRequest(user.id);
          await refresh();
          notifications.show({
            title: '用户已删除',
            message: '用户账号已从系统移除',
            color: 'green',
          });
        } catch {
          // API 客户端已统一提示错误。
        }
      },
    });
  };

  function toggleDisabled(user: UserItem) {
    if (!user.disabledAt) {
      modals.openConfirmModal({
        title: '禁用用户',
        centered: true,
        children: (
          <Text size="sm">
            禁用「{user.name}
            」会立即撤销其全部会话，并阻止后续登录。确认继续吗？
          </Text>
        ),
        labels: { confirm: '禁用并撤销会话', cancel: '取消' },
        confirmProps: { color: 'red' },
        onConfirm: () => updateUser.mutate({ id: user.id, disabled: true }),
      });
    } else {
      updateUser.mutate({ id: user.id, disabled: false });
    }
  }
  return { toggleDisabled, deleteUser };
}
