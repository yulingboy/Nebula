/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { memberChanges, rebaseDraft } from './draft';

const local = { original: ['a', 'b'], ids: ['b', 'c'], version: 'v1' };
test('成员调整只提交相对基线的增删', () => {
  expect(memberChanges(local.original, local.ids)).toEqual({ added: ['c'], removed: ['a'] });
});
test('合并保留远端新增和删除，更新下一次提交的基线', () => {
  const latest = ['a', 'd'];
  const next = rebaseDraft(local, latest, 'v2');
  expect(next).toEqual({ original: latest, ids: ['d', 'c'], version: 'v2' });
  expect(memberChanges(next!.original, next!.ids)).toEqual({ added: ['c'], removed: ['a'] });
});
test('双方已完成相同变更时无需再次保存', () => {
  expect(rebaseDraft(local, ['b', 'c', 'd'], 'v2')).toBeNull();
});
