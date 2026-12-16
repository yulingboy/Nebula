import { ActionIcon, Badge, Button, Group, Menu, Text } from '@mantine/core';
import {
  IconArrowLeft,
  IconDots,
  IconPencil,
  IconPlus,
  IconShare,
  IconTrash,
} from '@tabler/icons-react';
import { Link } from 'react-router';
import { formatRelative } from '@/lib/format';
import type { BoardDetail } from '@/lib/types';
import type { Breakpoint } from './boardLayout';

export function BoardHeader({
  board,
  editable,
  dirty,
  saving,
  canUseWidgets,
  breakpoint,
  onShare,
  onEdit,
  onAdd,
  onSave,
  onDelete,
}: {
  board: BoardDetail;
  editable: boolean;
  dirty: boolean;
  saving: boolean;
  canUseWidgets: boolean;
  breakpoint: Breakpoint;
  onShare: () => void;
  onEdit: () => void;
  onAdd: () => void;
  onSave: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <Link
        to="/dashboard"
        className="mb-4 inline-flex shrink-0 items-center gap-1 text-sm text-[var(--mantine-color-dimmed)] hover:underline"
      >
        <IconArrowLeft size={15} /> 返回仪表盘
      </Link>

      <div className="mb-5 flex shrink-0 flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Group gap="sm" wrap="wrap">
            <h1 className="m-0 text-[28px] font-semibold leading-tight">{board.name}</h1>
            <Badge variant={board.visibility === 'PUBLIC' ? 'light' : 'default'} size="sm">
              {board.visibility === 'PUBLIC' ? '公开只读' : '私有'}
            </Badge>
            {!editable ? (
              <Badge variant="light" color="gray" size="sm">
                只读
              </Badge>
            ) : null}
          </Group>
          <Text size="sm" c="dimmed" mt={6}>
            {board.description || '暂无描述'} · {board.widgetCount} 个组件 · 更新于{' '}
            {formatRelative(board.updatedAt)}
          </Text>
        </div>
        <Group gap="xs" wrap="wrap">
          {board.canManage ? (
            <Button variant="default" leftSection={<IconShare size={15} />} onClick={onShare}>
              共享
            </Button>
          ) : null}
          {editable ? (
            <Button variant="default" leftSection={<IconPencil size={15} />} onClick={onEdit}>
              编辑信息
            </Button>
          ) : null}
          {editable ? (
            <Button
              variant="default"
              leftSection={<IconPlus size={16} />}
              onClick={onAdd}
              disabled={!canUseWidgets}
            >
              添加组件
            </Button>
          ) : null}
          {editable ? (
            <Button loading={saving} disabled={!dirty} onClick={onSave}>
              {dirty ? '保存布局' : '布局已保存'}
            </Button>
          ) : null}
          {board.canManage ? (
            <Menu position="bottom-end" withinPortal>
              <Menu.Target>
                <ActionIcon variant="default" size="lg" aria-label="看板更多操作">
                  <IconDots size={17} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Item color="red" leftSection={<IconTrash size={15} />} onClick={onDelete}>
                  删除看板
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          ) : null}
        </Group>
      </div>

      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-2 text-xs text-[var(--mantine-color-dimmed)]">
        <Badge size="xs" variant="light" color="gray">
          断点 {breakpoint}
        </Badge>
        {editable ? (
          <span>拖动组件标题栏移动；拖动组件右下角调整尺寸。每个断点独立保存。</span>
        ) : (
          <span>你对此看板只有查看权限。</span>
        )}
        {dirty ? (
          <Text span size="xs" c="orange.6" fw={600}>
            有未保存的布局更改
          </Text>
        ) : null}
      </div>
    </>
  );
}
