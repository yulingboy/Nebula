import { useQueryClient } from '@tanstack/react-query';
import { AccessEditorModal } from '@/components/common/AccessEditorModal';
import { updateAppAccess } from '@/api';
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
        await updateAppAccess(app.id, grants);
        await queryClient.invalidateQueries({ queryKey: ['apps'] });
        await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      }}
    />
  );
}
