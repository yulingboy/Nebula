import { describe, expect, test } from 'bun:test';
import {
  ApiError,
  NETWORK_ERROR_MESSAGE,
  type FetchLike,
  createApiClient,
  getErrorMessage,
  isNetworkError,
} from './index';

describe('api error messages', () => {
  test('turns browser network failures into a friendly message', () => {
    const error = new TypeError('Failed to fetch');
    expect(isNetworkError(error)).toBe(true);
    expect(getErrorMessage(error)).toBe(NETWORK_ERROR_MESSAGE);
  });

  test('keeps API server messages unchanged', () => {
    const error = new ApiError('应用已保存', 400, 'INVALID_INPUT', 'request-1');
    expect(isNetworkError(error)).toBe(false);
    expect(getErrorMessage(error)).toBe('应用已保存（请求 ID：request-1）');
  });
});

describe('createApiClient', () => {
  test('uses the configured base URL, credentials and headers', async () => {
    const calls: { input: RequestInfo | URL; init?: RequestInit }[] = [];
    const fetchMock: FetchLike = async (input, init) => {
      calls.push({ input, init });
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };
    const client = createApiClient({
      baseUrl: 'https://api.example.com/v2/',
      credentials: 'omit',
      headers: { 'x-client': 'workspace-web' },
      fetch: fetchMock,
    });

    const result = await client.get<{ ok: boolean }>('/projects', {
      page: 2,
      empty: '',
      missing: undefined,
    });

    expect(result).toEqual({ ok: true });
    expect(String(calls[0]?.input)).toBe('https://api.example.com/v2/projects?page=2');
    expect(calls[0]?.init?.credentials).toBe('omit');
    expect(new Headers(calls[0]?.init?.headers).get('x-client')).toBe('workspace-web');
  });

  test('wraps failed fetch calls in ApiError', async () => {
    const client = createApiClient({
      fetch: async () => {
        throw new TypeError('Failed to fetch');
      },
    });

    await expect(client.get('/projects')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      status: 0,
      message: NETWORK_ERROR_MESSAGE,
    });
  });
});
