export function memberChanges(original: string[], selected: string[]) {
  const before = new Set(original);
  const after = new Set(selected);
  return {
    added: selected.filter((id) => !before.has(id)),
    removed: original.filter((id) => !after.has(id)),
  };
}

export interface AccessDraft {
  original: string[];
  ids: string[];
  version: string;
}

// 只把本地实际增删应用到最新集合，保留其他管理员的修改。
export function rebaseDraft(
  draft: AccessDraft,
  latest: string[],
  version: string,
): AccessDraft | null {
  const { added, removed } = memberChanges(draft.original, draft.ids);
  const ids = new Set(latest);
  for (const id of removed) ids.delete(id);
  for (const id of added) ids.add(id);
  if (ids.size === latest.length && latest.every((id) => ids.has(id))) return null;
  return { original: latest, version, ids: [...ids] };
}
