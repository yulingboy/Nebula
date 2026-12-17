/** 只接受与应用同源的相对路由，防止路径被用作开放重定向。 */
export function normalizeChildPath(
  baseUrl: string,
  path: string | null | undefined,
): string | null {
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.length > 2048) return null;
  try {
    const base = new URL(baseUrl);
    const target = new URL(path, base);
    if (target.origin !== base.origin) return null;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return null;
  }
}

export function appOrigin(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.origin : null;
  } catch {
    return null;
  }
}

/** iframe 首次加载时直接落到已保存的子路由，避免先从根路由再 replace。 */
export function appFrameUrl(baseUrl: string, path: string | null | undefined): string {
  const safePath = normalizeChildPath(baseUrl, path);
  if (!safePath) return baseUrl;
  try {
    return new URL(safePath, baseUrl).toString();
  } catch {
    return baseUrl;
  }
}
