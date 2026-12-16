import type { ComponentType } from 'react';
import { Popover, Text, TextInput, UnstyledButton } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import type { NavItem } from '@/routes/config';

export interface SearchItem extends NavItem {
  section: string;
}

export function MenuSearch({
  search,
  setSearch,
  searchOpen,
  setSearchOpen,
  searchResults,
}: {
  search: string;
  setSearch: (value: string) => void;
  searchOpen: boolean;
  setSearchOpen: (value: boolean) => void;
  searchResults: Array<SearchItem & { icon: ComponentType<{ size?: number }> }>;
}) {
  const navigate = useNavigate();
  return (
    <div className="flex flex-1 justify-center">
      <Popover
        opened={searchOpen && searchResults.length > 0}
        onChange={setSearchOpen}
        position="bottom"
        width={330}
        withinPortal
      >
        <Popover.Target>
          <TextInput
            value={search}
            onChange={(event) => {
              setSearch(event.currentTarget.value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            onBlur={() => window.setTimeout(() => setSearchOpen(false), 120)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && searchResults[0]) {
                setSearch('');
                setSearchOpen(false);
                void navigate(searchResults[0].to);
              }
              if (event.key === 'Escape') setSearchOpen(false);
            }}
            leftSection={<IconSearch size={15} />}
            placeholder="搜索菜单…"
            aria-label="搜索菜单"
            size="xs"
            className="w-full max-w-[280px]"
            visibleFrom="sm"
          />
        </Popover.Target>
        <Popover.Dropdown p={4}>
          {searchResults.map((item) => {
            const Icon = item.icon;
            return (
              <UnstyledButton
                key={item.to}
                className="flex w-full items-center gap-2 rounded px-2 py-2 text-sm hover:bg-[var(--mantine-color-default-hover)]"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setSearch('');
                  setSearchOpen(false);
                  void navigate(item.to);
                }}
              >
                <Icon size={16} />
                <span className="flex-1 text-left">{item.label}</span>
                <Text size="xs" c="dimmed">
                  {item.section}
                </Text>
              </UnstyledButton>
            );
          })}
        </Popover.Dropdown>
      </Popover>
    </div>
  );
}
