import { useEffect, useState } from 'react';
import { Text } from '@mantine/core';
import type { HomeWidgetItem } from '@/types';

export function ClockWidget({ widget }: { widget: HomeWidgetItem }) {
  const format = widget.config.format === '12h' ? '12h' : '24h';
  const showSeconds = widget.config.showSeconds === true;
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), showSeconds ? 1000 : 30_000);
    return () => window.clearInterval(timer);
  }, [showSeconds]);
  const time = new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: showSeconds ? '2-digit' : undefined,
    hour12: format === '12h',
  }).format(now);
  const date = new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(now);
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <Text fw={700} fz={38} lh={1.15} className="tabular-nums">
        {time}
      </Text>
      <Text size="sm" mt="xs">
        {date}
      </Text>
    </div>
  );
}
