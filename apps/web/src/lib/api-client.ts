import type { ApiErrorBody } from '@workspace/contracts';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly requestId?: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const NETWORK_ERROR_MESSAGE =
  '无法连接到服务器，请检查网络连接，并确认后端服务正在运行后重试。';

export function isNetworkError(error: unknown): boolean {
  if (error instanceof ApiError) return error.code === 'NETWORK_ERROR';
  return (
    error instanceof Error &&
    /failed to fetch|networkerror|load failed|fetch failed/i.test(error.message)
  );
}

function queryString(params: Record<string, unknown> | undefined): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !(init.body instanceof FormData) && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }
  let response: Response;
  let text: string;
  try {
    response = await fetch(`/api/v1${path}`, {
      credentials: 'include',
      ...init,
      headers,
    });
    text = await response.text();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(NETWORK_ERROR_MESSAGE, 0, 'NETWORK_ERROR');
  }
  let payload: unknown = undefined;
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = text;
    }
  }
  if (!response.ok) {
    const body = (payload ?? {}) as Partial<ApiErrorBody> & {
      details?: Record<string, unknown>;
    };
    const message =
      typeof body.message === 'string'
        ? body.message
        : Array.isArray(body.message)
          ? body.message.join('；')
          : `请求失败（HTTP ${response.status}）`;
    throw new ApiError(
      message,
      response.status,
      body.code ?? 'REQUEST_FAILED',
      body.requestId ?? response.headers.get('x-request-id') ?? undefined,
      body.details,
    );
  }
  return payload as T;
}

type Params = Record<string, unknown>;

export const api = {
  get<T>(path: string, params?: Params) {
    return apiFetch<T>(`${path}${queryString(params)}`);
  },
  post<T>(path: string, body?: unknown) {
    return apiFetch<T>(path, {
      method: 'POST',
      body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  },
  patch<T>(path: string, body?: unknown) {
    return apiFetch<T>(path, {
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  },
  put<T>(path: string, body?: unknown) {
    return apiFetch<T>(path, {
      method: 'PUT',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  },
  delete<T>(path: string, body?: unknown) {
    return apiFetch<T>(path, {
      method: 'DELETE',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  },
};

export function getErrorMessage(error: unknown, fallback = '操作失败，请稍后重试'): string {
  if (error instanceof ApiError) {
    return error.requestId ? `${error.message}（请求 ID：${error.requestId}）` : error.message;
  }
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  if (error instanceof Error) return error.message;
  return fallback;
}

export async function downloadFromApi(path: string, filename: string): Promise<void> {
  const response = await fetch(`/api/v1${path}`, { credentials: 'include' });
  if (!response.ok) {
    let message = '导出失败';
    try {
      const body = (await response.json()) as { message?: string; requestId?: string };
      message = body.message ?? message;
    } catch {
      // 非 JSON 错误响应。
    }
    throw new ApiError(message, response.status, 'DOWNLOAD_FAILED');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
