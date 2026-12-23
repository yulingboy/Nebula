import { Text } from '@mantine/core';
import type { HomeWidgetItem } from '@/types';

export function NoteWidget({ widget }: { widget: HomeWidgetItem }) {
  const content = typeof widget.config.content === 'string' ? widget.config.content.trim() : '';
  return (
    <Text size="sm" className="whitespace-pre-wrap">
      {content || '还没有填写内容'}
    </Text>
  );
}
