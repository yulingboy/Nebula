import { useQueryClient } from '@tanstack/react-query';
import { AccessEditorModal } from '@/components/common/AccessEditorModal';
import { api } from '@workspace/api-client';
import type { AppItem } from '@/lib/types';

export function AppAccessModal({ app, onClose }: { app: AppItem; onClose: () => void }) {
  const queryClient = useQueryClient();
  return (
    <AccessEditorModal
      opened
      onClose={onClose}
      title="应用群组授权"
      resourceName={app.name}
      grants={app.access}
      onSave={async (grants) => {
        await api.put(`/apps/${app.id}/access`, { grants });
        await queryClient.invalidateQueries({ queryKey: ['apps'] });
        await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      }}
    />
  );
}
