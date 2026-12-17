import { useEffect, useMemo, useState } from 'react';
import { ScrollArea, TextInput, ThemeIcon, Text, UnstyledButton } from '@mantine/core';
import { IconAppWindow, IconHome, IconSearch } from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Modal } from '@mantine/core';
import { listApps } from '@/api';
import { useCan } from '@/hooks/use-me';
import { getVisibleMenuSections } from '@/routes/config';
import { safeExternalUrl } from '@/utils/format';

export function QuickSearchModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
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
  const pages = useMemo(() => {
    const home = { to: '/', label: '首页' };
    if (!can('admin:access')) return [home];
    const sections = getVisibleMenuSections(can);
    return [
      home,
      ...sections.flatMap((section) =>
        section.items.map((item) => ({ to: item.to, label: item.label })),
      ),
    ];
  }, [can]);
  const pageResults = pages.filter((page) => page.label.toLowerCase().includes(word)).slice(0, 8);
  const apps = appsQuery.data?.items ?? [];
  const appResults = word
    ? apps
        .filter((app) =>
          [app.name, app.description, app.url, app.category?.name]
            .filter(Boolean)
            .join('\n')
            .toLowerCase()
            .includes(word),
        )
        .slice(0, 8)
    : [];

  return (
    <Modal opened={opened} onClose={onClose} title="搜索" size="lg" centered>
      <TextInput
        autoFocus
        size="md"
        leftSection={<IconSearch size={18} />}
        placeholder="搜索应用、页面…"
        aria-label="搜索应用或页面"
        value={search}
        onChange={(event) => setSearch(event.currentTarget.value)}
      />
      <ScrollArea.Autosize mah={440} mt="md" type="auto">
        {(word || pageResults.length > 0) && pageResults.length > 0 ? (
          <div className="mb-4">
            <Text size="xs" c="dimmed" fw={600} mb={4}>
              页面
            </Text>
            <div className="flex flex-col gap-1">
              {pageResults.map((page) => (
                <UnstyledButton
                  key={page.to}
                  component={Link}
                  to={page.to}
                  onClick={onClose}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left hover:bg-[var(--mantine-color-default-hover)]"
                >
                  {page.to === '/' ? <IconHome size={16} /> : <IconAppWindow size={16} />}
                  <Text size="sm">{page.label}</Text>
                </UnstyledButton>
              ))}
            </div>
          </div>
        ) : null}
        {!word ? (
          <Text size="sm" c="dimmed" py="md">
            输入应用名称、描述或页面名称开始搜索。
          </Text>
        ) : appsQuery.isPending ? (
          <Text size="sm" c="dimmed" py="md">
            正在读取应用…
          </Text>
        ) : appResults.length > 0 ? (
          <div>
            <Text size="xs" c="dimmed" fw={600} mb={4}>
              应用
            </Text>
            <div className="flex flex-col gap-1">
              {appResults.map((app) => {
                const href = safeExternalUrl(app.url);
                return (
                  <UnstyledButton
                    key={app.id}
                    component="a"
                    href={href ?? undefined}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={onClose}
                    className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-[var(--mantine-color-default-hover)]"
                  >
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
                  </UnstyledButton>
                );
              })}
            </div>
          </div>
        ) : null}
        {word && pages.length > 0 && pageResults.length === 0 && appResults.length === 0 ? (
          <Text size="sm" c="dimmed" py="md">
            没有找到匹配的应用或页面。
          </Text>
        ) : null}
      </ScrollArea.Autosize>
    </Modal>
  );
}
