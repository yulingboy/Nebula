import { FRAMEWORK_APP_KEY } from '@workspace/contracts';
import type { PermissionDefinitionDto } from '@/types';

export interface PermissionModuleGroup {
  key: string;
  label: string;
  items: PermissionDefinitionDto[];
}

export interface PermissionAppGroup {
  key: string;
  name: string;
  slug: string;
  builtin: boolean;
  modules: PermissionModuleGroup[];
}

/** 将权限目录整理成 应用 → 模块 → 权限点，框架的系统权限归到内置应用中。 */
export function groupPermissionCatalog(items: PermissionDefinitionDto[]): PermissionAppGroup[] {
  const apps = new Map<string, PermissionAppGroup>();
  for (const item of items) {
    const isAppPoint = item.source === 'APP' && item.appId;
    const key = isAppPoint ? item.appId! : FRAMEWORK_APP_KEY;
    let app = apps.get(key);
    if (!app) {
      app = {
        key,
        name: isAppPoint ? (item.appName ?? item.appSlug ?? '应用') : '框架',
        slug: isAppPoint ? (item.appSlug ?? '') : 'framework',
        builtin: !isAppPoint,
        modules: [],
      };
      apps.set(key, app);
    }
    const moduleKey = isAppPoint ? (item.module ?? '未分模块') : item.group;
    let module = app.modules.find((entry) => entry.key === moduleKey);
    if (!module) {
      module = { key: moduleKey, label: moduleKey, items: [] };
      app.modules.push(module);
    }
    module.items.push(item);
  }
  return [...apps.values()].sort((a, b) => {
    if (a.builtin !== b.builtin) return a.builtin ? -1 : 1;
    return a.name.localeCompare(b.name, 'zh-CN');
  });
}
