import { Group, Text } from '@mantine/core';
import { IconArrowUpRight, IconLink } from '@tabler/icons-react';
import { safeExternalUrl } from '@/utils/format';
import type { HomeWidgetItem } from '@/types';
import { quickLinksFromConfig } from './definitions';

export function QuickLinksWidget({ widget }: { widget: HomeWidgetItem }) {
  const links = quickLinksFromConfig(widget.config);
  if (links.length === 0) {
    return (
      <Group gap="xs" className="text-[var(--mantine-color-dimmed)]">
        <IconLink size={15} />
        <Text size="sm">还没有添加快捷链接</Text>
      </Group>
    );
  }
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {links.flatMap((link) => {
        const href = safeExternalUrl(link.url);
        if (!href) return [];
        return (
          <a
            key={`${link.label}-${link.url}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-md border border-[var(--mantine-color-default-border)] px-3 py-2 text-sm text-[var(--mantine-color-text)] no-underline hover:border-[var(--mantine-primary-color-filled)]"
          >
            <Text size="sm" truncate className="min-w-0 flex-1">
              {link.label}
            </Text>
            <IconArrowUpRight size={14} aria-hidden />
          </a>
        );
      })}
    </div>
  );
}
