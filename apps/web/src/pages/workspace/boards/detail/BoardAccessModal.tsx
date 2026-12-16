import { AccessEditorModal } from '@/components/common/AccessEditorModal';
import { api } from '@/lib/api-client';
import type { BoardDetail } from '@/lib/types';

export function BoardAccessModal({
  board,
  onClose,
  onSaved,
}: {
  board: BoardDetail;
  onClose: () => void;
  onSaved: (access: BoardDetail['access']) => void;
}) {
  return (
    <AccessEditorModal
      opened
      onClose={onClose}
      title="看板群组授权"
      resourceName={board.name}
      grants={board.access}
      onSave={async (grants) => {
        await api.put(`/boards/${board.id}/access`, { grants });
        const groupMap = new Map(board.access.map((grant) => [grant.groupId, grant.group]));
        onSaved(
          grants.map((grant) => ({
            ...grant,
            group: groupMap.get(grant.groupId) ?? {
              id: grant.groupId,
              name: grant.groupId,
              color: null,
            },
          })),
        );
      }}
    />
  );
}
