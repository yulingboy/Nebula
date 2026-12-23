/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { orderWidgets, reorder } from './widget-order';

test('unconfigured widgets follow configured widgets in server order', () => {
  const widgets = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  expect(orderWidgets(widgets, ['c', 'removed', 'a']).map((w) => w.id)).toEqual([
    'c',
    'a',
    'b',
    'd',
  ]);
  expect(widgets[0]?.id).toBe('a');
});

test('layout moves preserve every widget and ignore out of bounds moves', () => {
  const ids = ['a', 'b', 'c'];
  expect(reorder(ids, 0, 2)).toEqual(['b', 'c', 'a']);
  expect(reorder(ids, 2, 0)).toEqual(['c', 'a', 'b']);
  expect(reorder(ids, 0, -1)).toBe(ids);
  expect(reorder(ids, 2, 3)).toBe(ids);
});
