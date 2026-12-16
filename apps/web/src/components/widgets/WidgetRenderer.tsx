import { useEffect, useState } from 'react';
import { Anchor, Text, ThemeIcon } from '@mantine/core';
import { IconApps, IconExternalLink } from '@tabler/icons-react';
import ReactMarkdown from 'react-markdown';
import { initials, safeExternalUrl } from '@/lib/format';
import type { AppItem, WidgetInstanceDto } from '@/lib/types';

function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

function safeTimeZone(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  try {
    new Intl.DateTimeFormat('zh-CN', { timeZone: value.trim() }).format();
    return value.trim();
  } catch {
    return undefined;
  }
}

function WidgetTitle({ title }: { title?: unknown }) {
  if (typeof title !== 'string' || !title.trim()) return null;
  return (
    <Text size="xs" c="dimmed" fw={500} mb={2}>
      {title}
    </Text>
  );
}

function AppLinkWidget({ config, apps }: { config: Record<string, unknown>; apps: AppItem[] }) {
  const app =
    typeof config.appId === 'string' ? apps.find((item) => item.id === config.appId) : undefined;
  const title = typeof config.title === 'string' && config.title.trim() ? config.title : app?.name;
  if (!app) {
    return (
      <div className="flex h-full items-center justify-center p-4 text-center">
        <div>
          <ThemeIcon variant="light" color="gray" size={36} radius="md" mx="auto">
            <IconApps size={19} />
          </ThemeIcon>
          <Text size="sm" fw={500} mt={8}>
            {title || '未选择应用'}
          </Text>
          <Text size="xs" c="dimmed">
            请配置一个你有权访问的应用
          </Text>
        </div>
      </div>
    );
  }
  const href = safeExternalUrl(app.url);
  const content = (
    <div className="flex h-full flex-col justify-between gap-2 p-3">
      <div className="flex items-start gap-2.5">
        <ThemeIcon variant="light" color="brand" size={34} radius="md">
          <span className="text-xs font-semibold">{initials(app.name)}</span>
        </ThemeIcon>
        <div className="min-w-0 flex-1">
          <Text fw={600} size="sm" truncate>
            {title ?? app.name}
          </Text>
          {config.showDescription !== false ? (
            <Text size="xs" c="dimmed" lineClamp={2} mt={2}>
              {app.description || app.url}
            </Text>
          ) : null}
        </div>
      </div>
      <div className="flex items-center justify-end gap-1 text-xs text-[var(--mantine-color-dimmed)]">
        打开
        <IconExternalLink size={13} />
      </div>
    </div>
  );
  return href ? (
    <Anchor
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      underline="never"
      className="block h-full hover:bg-[var(--mantine-color-default-hover)]"
    >
      {content}
    </Anchor>
  ) : (
    content
  );
}

function ClockWidget({ config }: { config: Record<string, unknown> }) {
  const now = useNow();
  const zone = safeTimeZone(config.timeZone);
  const hour12 = config.format === '12h';
  const showSeconds = config.showSeconds === true;
  let text: string;
  try {
    text = new Intl.DateTimeFormat('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      ...(showSeconds ? { second: '2-digit' } : {}),
      hour12,
      timeZone: zone,
    }).format(now);
  } catch {
    text = now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12 });
  }
  return (
    <div className="flex h-full flex-col items-center justify-center p-3 text-center">
      <Text
        fw={600}
        style={{
          fontSize: 'clamp(26px, 4vw, 44px)',
          lineHeight: 1.1,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {text}
      </Text>
      {zone ? (
        <Text size="xs" c="dimmed" mt={6}>
          {zone}
        </Text>
      ) : null}
    </div>
  );
}

function DateWidget({ config }: { config: Record<string, unknown> }) {
  const now = useNow(30_000);
  const zone = safeTimeZone(config.timeZone);
  let text: string;
  try {
    text = new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      ...(config.showWeekday !== false ? { weekday: 'long' } : {}),
      timeZone: zone,
    }).format(now);
  } catch {
    text = now.toLocaleDateString('zh-CN');
  }
  return (
    <div className="flex h-full flex-col items-center justify-center p-3 text-center">
      <Text fw={600} style={{ fontSize: 'clamp(18px, 2.4vw, 26px)', lineHeight: 1.3 }}>
        {text}
      </Text>
      {zone ? (
        <Text size="xs" c="dimmed" mt={6}>
          {zone}
        </Text>
      ) : null}
    </div>
  );
}

function TextWidget({ config }: { config: Record<string, unknown> }) {
  const align = config.align === 'center' || config.align === 'right' ? config.align : 'left';
  return (
    <div className="flex h-full flex-col overflow-auto p-3">
      <WidgetTitle title={config.title} />
      <Text
        size="sm"
        style={{ whiteSpace: 'pre-wrap', textAlign: align, overflowWrap: 'anywhere' }}
      >
        {typeof config.content === 'string' ? config.content : ''}
      </Text>
    </div>
  );
}

function MarkdownWidget({ config }: { config: Record<string, unknown> }) {
  return (
    <div className="flex h-full flex-col overflow-auto p-3">
      <WidgetTitle title={config.title} />
      <div className="ws-markdown">
        <ReactMarkdown skipHtml>
          {typeof config.content === 'string' ? config.content : ''}
        </ReactMarkdown>
      </div>
    </div>
  );
}

export function WidgetRenderer({ widget, apps }: { widget: WidgetInstanceDto; apps: AppItem[] }) {
  const config = (widget.config ?? {}) as Record<string, unknown>;
  switch (widget.type) {
    case 'app-link':
      return <AppLinkWidget config={config} apps={apps} />;
    case 'clock':
      return <ClockWidget config={config} />;
    case 'date':
      return <DateWidget config={config} />;
    case 'text':
      return <TextWidget config={config} />;
    case 'markdown':
      return <MarkdownWidget config={config} />;
    default:
      return (
        <div className="flex h-full items-center justify-center p-4 text-center">
          <div>
            <Text size="sm" fw={500}>
              未知组件类型
            </Text>
            <Text size="xs" c="dimmed">
              {widget.type}
            </Text>
          </div>
        </div>
      );
  }
}
