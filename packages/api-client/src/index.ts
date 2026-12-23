import type { ApiErrorBody } from '@workspace/contracts';
export { allPages } from './all-pages';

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

function queryString(params: object | undefined): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}

export type ApiQueryParams = Record<string, unknown>;

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ApiErrorContext {
  path: string;
  method: string;
}

export interface ApiClientOptions {
  /** API base URL for this client. Defaults to `/api/v1`. */
  baseUrl?: string;
  /** `credentials` passed to fetch. Defaults to `include` for cookie auth. */
  credentials?: RequestCredentials;
  /** Default headers merged into every request. Per-request headers take precedence. */
  headers?: HeadersInit;
  /** Custom fetch implementation, useful for tests or non-browser runtimes. */
  fetch?: FetchLike;
  /** Global error interceptor. Called before the rejected request reaches the caller. */
  onError?: (error: ApiError, context: ApiErrorContext) => void;
}

export interface ApiClient {
  request<T>(path: string, init?: RequestInit): Promise<T>;
  get<T>(path: string, params?: object, signal?: AbortSignal): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
  patch<T>(path: string, body?: unknown): Promise<T>;
  put<T>(path: string, body?: unknown): Promise<T>;
  delete<T>(path: string, body?: unknown): Promise<T>;
  download(path: string, filename: string): Promise<void>;
}

export function createApiClient(options: ApiClientOptions = {}): ApiClient {
  const baseUrl = (options.baseUrl ?? '/api/v1').replace(/\/+$/, '');
  const defaultCredentials = options.credentials ?? 'include';
  const defaultHeaders = options.headers;
  const fetchImpl = options.fetch ?? globalThis.fetch;
  const notifyError = (error: ApiError, path: string, method: string) => {
    try {
      options.onError?.(error, { path, method });
    } catch {
      // 拦截器异常不能掩盖原始请求错误。
    }
  };

  const urlFor = (path: string) => `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const headersFor = (input?: HeadersInit) => {
    const headers = new Headers(defaultHeaders);
    if (input) new Headers(input).forEach((value, key) => headers.set(key, value));
    return headers;
  };

  const request = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
    const method = (init.method ?? 'GET').toUpperCase();
    const headers = headersFor(init.headers);
    if (init.body && !(init.body instanceof FormData) && !headers.has('content-type')) {
      headers.set('content-type', 'application/json');
    }
    let response: Response;
    let text: string;
    try {
      response = await fetchImpl(urlFor(path), {
        credentials: defaultCredentials,
        ...init,
        headers,
      });
      text = await response.text();
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error;
      const networkError = new ApiError(NETWORK_ERROR_MESSAGE, 0, 'NETWORK_ERROR');
      notifyError(networkError, path, method);
      throw networkError;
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
      const apiError = new ApiError(
        message,
        response.status,
        body.code ?? 'REQUEST_FAILED',
        body.requestId ?? response.headers.get('x-request-id') ?? undefined,
        body.details,
      );
      notifyError(apiError, path, method);
      throw apiError;
    }
    return payload as T;
  };

  const get = <T>(path: string, params?: object, signal?: AbortSignal) =>
    request<T>(`${path}${queryString(params)}`, { signal });

  const post = <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'POST',
      body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
    });

  const patch = <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PATCH',
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  const put = <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'PUT',
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  const remove = <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: 'DELETE',
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  const download = async (path: string, filename: string): Promise<void> => {
    let response: Response;
    try {
      response = await fetchImpl(urlFor(path), {
        credentials: defaultCredentials,
        headers: headersFor(),
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error;
      const networkError = new ApiError(NETWORK_ERROR_MESSAGE, 0, 'NETWORK_ERROR');
      notifyError(networkError, path, 'GET');
      throw networkError;
    }
    if (!response.ok) {
      let message = '导出失败';
      let requestId: string | undefined;
      try {
        const body = (await response.json()) as { message?: string; requestId?: string };
        message = body.message ?? message;
        requestId = body.requestId;
      } catch {
        // 非 JSON 错误响应。
      }
      const apiError = new ApiError(message, response.status, 'DOWNLOAD_FAILED', requestId);
      notifyError(apiError, path, 'GET');
      throw apiError;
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
  };

  return { request, get, post, patch, put, delete: remove, download };
}

export const api = createApiClient();

export function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  return api.request<T>(path, init);
}

export function getErrorMessage(error: unknown, fallback = '操作失败，请稍后重试'): string {
  if (error instanceof ApiError) {
    return error.requestId ? `${error.message}（请求 ID：${error.requestId}）` : error.message;
  }
  if (isNetworkError(error)) return NETWORK_ERROR_MESSAGE;
  if (error instanceof Error) return error.message;
  return fallback;
}

export function downloadFromApi(path: string, filename: string): Promise<void> {
  return api.download(path, filename);
}
