import { describe, expect, test } from 'bun:test';
import { ApiError, NETWORK_ERROR_MESSAGE, getErrorMessage, isNetworkError } from './api-client';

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
