import { describe, expect, test } from 'bun:test';
import { WIDGET_DEFINITIONS, validateWidgetConfig } from './index';

describe('widget definitions', () => {
  test('every definition has a unique type and valid default config', () => {
    const types = WIDGET_DEFINITIONS.map((definition) => definition.type);
    expect(new Set(types).size).toBe(types.length);
    for (const definition of WIDGET_DEFINITIONS) {
      expect(validateWidgetConfig(definition.type, definition.defaultConfig).success).toBe(true);
    }
  });

  test('rejects unknown types and oversized content', () => {
    expect(validateWidgetConfig('iframe', {}).success).toBe(false);
    expect(validateWidgetConfig('text', { content: 'x'.repeat(2001) }).success).toBe(false);
  });
});
