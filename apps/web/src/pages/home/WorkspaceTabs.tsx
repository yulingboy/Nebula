import { AppIcon } from '@/components/common/AppIcon';
import { ActionIcon } from '@mantine/core';
import { IconAppWindow, IconHome, IconX } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import { tabUrl, type WorkspaceState } from './workspace';

export function WorkspaceTabs({
  tabs: openTabs,
  activeId: activeTabId,
  showIcons,
  closeAppTab,
}: WorkspaceState & { showIcons: boolean; closeAppTab: (id: string) => void }) {
  const navigate = useNavigate();
  return (
    <div className="shrink-0 border-b border-[var(--mantine-color-default-border)] bg-[var(--mantine-color-body)]">
      <div className="flex h-12 w-full items-center px-5 md:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-xl bg-[var(--ws-subtle)] p-1">
          <button
            type="button"
            onClick={() => {
              void navigate('/');
            }}
            aria-current={activeTabId === null ? 'page' : undefined}
            className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm transition-colors ${
              activeTabId === null
                ? 'bg-[var(--mantine-color-body)] font-medium text-[var(--mantine-color-text)] shadow-sm'
                : 'text-[var(--mantine-color-dimmed)] hover:bg-[var(--mantine-color-body)] hover:text-[var(--mantine-color-text)]'
            }`}
          >
            <IconHome size={15} />
            首页
          </button>
          {openTabs.map((tab) => (
            <div
              key={tab.id}
              className={`flex h-8 max-w-[250px] shrink-0 items-center rounded-lg transition-colors ${
                activeTabId === tab.id
                  ? 'bg-[var(--mantine-color-body)] text-[var(--mantine-color-text)] shadow-sm'
                  : 'text-[var(--mantine-color-dimmed)] hover:bg-[var(--mantine-color-body)] hover:text-[var(--mantine-color-text)]'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  void navigate(tabUrl(tab));
                }}
                className="flex min-w-0 flex-1 items-center gap-1.5 px-2.5 py-1.5 text-sm"
                aria-label={`打开 ${tab.name} 标签页`}
                aria-current={activeTabId === tab.id ? 'page' : undefined}
              >
                <AppIcon src={tab.kind === 'app' && showIcons ? tab.icon : null} size={16}>
                  <IconAppWindow size={15} />
                </AppIcon>
                <span className="max-w-[170px] truncate">{tab.name}</span>
              </button>
              <ActionIcon
                size="xs"
                variant="transparent"
                color="gray"
                aria-label={`关闭 ${tab.name}`}
                onClick={() => closeAppTab(tab.id)}
                className="mr-1 shrink-0"
              >
                <IconX size={13} />
              </ActionIcon>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
