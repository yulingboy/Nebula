import { AppIcon } from '@/components/common/AppIcon';
import {
  ActionIcon,
  Anchor,
  Badge,
  Button,
  Group,
  Menu,
  Text,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import {
  IconDots,
  IconExternalLink,
  IconPencil,
  IconShare,
  IconStar,
  IconStarFilled,
  IconTrash,
  IconUserCog,
} from '@tabler/icons-react';
import { initials, safeExternalUrl } from '@/utils/format';
import type { AppItem } from '@/types';

export function AppRow({
  app,
  index,
  category,
  favoriteBusy,
  onFavorite,
  onEdit,
  onAccess,
  onTransferOwner,
  onDelete,
}: {
  app: AppItem;
  index: number;
  category?: { id: string; name: string; color?: string | null };
  favoriteBusy: boolean;
  onFavorite: () => void;
  onEdit: () => void;
  onAccess: () => void;
  onTransferOwner?: () => void;
  onDelete: () => void;
}) {
  const externalUrl = safeExternalUrl(app.url);

  return (
    <div
      key={app.id}
      className="flex flex-wrap items-center gap-3 px-4 py-3"
      style={{ borderTop: index === 0 ? undefined : '1px solid var(--ws-border)' }}
    >
      <ThemeIcon size={40} radius="md" variant="light" color={category?.color ?? 'brand'}>
        <AppIcon src={app.iconUrl ?? app.icon} size={24}>
          <span className="text-sm font-semibold">{initials(app.name)}</span>
        </AppIcon>
      </ThemeIcon>
      <div className="min-w-[180px] flex-1">
        <Group gap={6} wrap="nowrap">
          <Text fw={600} size="sm" truncate>
            {app.name}
          </Text>
          <Text size="xs" c="dimmed" ff="monospace">
            /{app.slug}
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
            loading={favoriteBusy}
            onClick={() => onFavorite()}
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
            onClick={() => onEdit()}
            aria-label={`编辑 ${app.name}`}
          >
            <IconPencil size={16} />
          </ActionIcon>
        ) : null}
        {app.canManage ? (
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray" aria-label={`更多 ${app.name} 操作`}>
                <IconDots size={17} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<IconShare size={15} />} onClick={() => onAccess()}>
                群组授权
              </Menu.Item>
              {onTransferOwner ? (
                <Menu.Item leftSection={<IconUserCog size={15} />} onClick={onTransferOwner}>
                  转移所有者
                </Menu.Item>
              ) : null}
              <Menu.Item
                color="red"
                leftSection={<IconTrash size={15} />}
                onClick={() => onDelete()}
              >
                删除应用
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        ) : null}
      </Group>
    </div>
  );
}
