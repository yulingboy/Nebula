import { useEffect, useState } from 'react';
import { Modal, ScrollArea, TextInput, ThemeIcon, Text, UnstyledButton } from '@mantine/core';
import { IconAppWindow, IconSearch } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { listApps } from '@/api';
import { useCan } from '@/hooks/use-me';
import { safeExternalUrl } from '@/utils/format';
import type { AppItem } from '@/types';

export function QuickSearchModal({
  opened,
  onClose,
  onOpenApp,
}: {
  opened: boolean;
  onClose: () => void;
  onOpenApp?: (app: AppItem) => void;
}) {
  const can = useCan();
  const [search, setSearch] = useState('');
  const appsQuery = useQuery({
    queryKey: ['quick-search-apps'],
    queryFn: () => listApps({ page: 1, pageSize: 100 }),
    enabled: opened && can('app:list'),
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!opened) setSearch('');
  }, [opened]);

  const word = search.trim().toLowerCase();
  const apps = appsQuery.data?.items ?? [];
  const appResults = word
    ? apps
        .filter((app) =>
          [app.name, app.slug, app.description, app.url, app.category?.name]
            .filter(Boolean)
            .join('\n')
            .toLowerCase()
            .includes(word),
        )
        .slice(0, 8)
    : [];

  return (
    <Modal opened={opened} onClose={onClose} title="搜索应用" size="lg" centered>
      <TextInput
        autoFocus
        size="md"
        leftSection={<IconSearch size={18} />}
        placeholder="搜索应用名称、描述、网址或分类…"
        aria-label="搜索应用"
        value={search}
        onChange={(event) => setSearch(event.currentTarget.value)}
      />
      <ScrollArea.Autosize mah={440} mt="md" type="auto">
        {!can('app:list') ? (
          <Text size="sm" c="dimmed" py="md">
            当前账号没有应用访问权限。
          </Text>
        ) : !word ? (
          <Text size="sm" c="dimmed" py="md">
            输入应用名称、描述、网址或分类开始搜索。
          </Text>
        ) : appsQuery.isPending ? (
          <Text size="sm" c="dimmed" py="md">
            正在读取应用…
          </Text>
        ) : appsQuery.isError ? (
          <Text size="sm" c="dimmed" py="md">
            应用列表读取失败，请稍后重试。
          </Text>
        ) : appResults.length === 0 ? (
          <Text size="sm" c="dimmed" py="md">
            没有找到匹配的应用。
          </Text>
        ) : (
          <div className="flex flex-col gap-1">
            {appResults.map((app) => {
              const href = safeExternalUrl(app.url);
              const content = (
                <>
                  <ThemeIcon size={32} radius="md" variant="light" color="brand">
                    {app.icon ? (
                      <img src={app.icon} alt="" className="h-5 w-5 object-contain" />
                    ) : (
                      <IconAppWindow size={16} />
                    )}
                  </ThemeIcon>
                  <div className="min-w-0 flex-1">
                    <Text size="sm" fw={500} truncate>
                      {app.name}
                    </Text>
                    <Text size="xs" c="dimmed" truncate>
                      {app.description || app.url}
                    </Text>
                  </div>
                </>
              );
              const className =
                'flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-[var(--mantine-color-default-hover)]';
              return onOpenApp ? (
                <UnstyledButton
                  key={app.id}
                  onClick={() => {
                    onClose();
                    onOpenApp(app);
                  }}
                  className={className}
                >
                  {content}
                </UnstyledButton>
              ) : (
                <UnstyledButton
                  key={app.id}
                  component="a"
                  href={href ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  className={className}
                >
                  {content}
                </UnstyledButton>
              );
            })}
          </div>
        )}
      </ScrollArea.Autosize>
    </Modal>
  );
}
