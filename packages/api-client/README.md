# @workspace/api-client

Workspace 前端共用的 fetch API 客户端。它负责统一处理：

- `/api/v1` 路径或自定义 `baseUrl`
- `credentials`
- JSON 请求体和 JSON 响应
- 非 2xx 响应的统一 `ApiError`（含 `code`、`requestId`、`details`）
- 网络错误和 `AbortError`
- 文件下载（浏览器 `Blob` + `a[download]`）

不依赖 React、Mantine 或 TanStack Query，可以直接在其他前端项目中复用。

## 当前 Web 应用

当前 Web 应用直接使用默认实例，默认请求前缀为 `/api/v1`，并携带 Cookie：

```ts
import { api, getErrorMessage } from '@workspace/api-client';

const users = await api.get<UsersResponse>('/users', { page: 1 });

try {
  await api.post('/apps', payload);
} catch (error) {
  console.error(getErrorMessage(error));
}
```

在同一 workspace 的新前端项目中，需要先在对应 `package.json` 里声明：

```json
{
  "dependencies": {
    "@workspace/api-client": "workspace:*"
  }
}
```

## 自定义实例

如果其他前端项目的 API 域名、版本前缀或认证方式不同，使用 `createApiClient`：

```ts
import { createApiClient } from '@workspace/api-client';

export const api = createApiClient({
  baseUrl: 'https://api.example.com/api/v2',
  credentials: 'include',
  headers: { 'x-client': 'another-app' },
  onError: (error, context) => {
    console.error(`${context.method} ${context.path}`, error);
  },
});
```

也可以传入自己的 `fetch` 实现用于测试或其他运行时：

```ts
const api = createApiClient({ baseUrl: '/api', fetch: myFetch });
```

## 导出

- `api`：默认实例（`/api/v1`、`credentials: 'include'`）
- `createApiClient`：创建独立配置的实例
- `apiFetch`：默认实例的通用请求方法
- `downloadFromApi`：默认实例的文件下载方法
- `ApiError`、`getErrorMessage`、`isNetworkError`、`NETWORK_ERROR_MESSAGE`
- `ApiClientOptions.onError`：所有请求错误在被抛出前统一回调，用来接入各项目的错误提示、登录跳转或上报
