import { Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { invalidateApps } from '@/app/query-client';
import { deleteApp as deleteAppRequest, setAppFavorite } from '@/api';
import type { AppItem } from '@/types';
export function useAppActions() {
  const queryClient = useQueryClient();
  const refreshApps = () => invalidateApps(queryClient);

  const favoriteMutation = useMutation({
    mutationFn: (app: AppItem) => setAppFavorite(app.id, !app.isFavorite),
    onSuccess: refreshApps,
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
          await deleteAppRequest(app.id);
          await invalidateApps(queryClient, true);
          notifications.show({ title: '应用已删除', message: app.name, color: 'green' });
        } catch {
          // API 客户端已统一提示错误。
        }
      },
    });
  };

  return { favoriteMutation, deleteApp };
}
