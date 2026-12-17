# Nebula iframe 通信协议

Nebula 工作区通过 `postMessage` 与 iframe 子应用通信，父框架和子应用都不得直接操作对方 DOM。
可复用运行时代码在 `@workspace/app-sdk`，Vue Router 子应用直接使用 `@workspace/app-sdk/vue`。

## 数据与 URL

应用同时有：

- `name`：中文名称，显示在 tab 上，例如 `星云演示台`
- `slug`：唯一英文名称，用于路由与子应用匹配，例如 `nebula-demo`

工作区 URL：

- `/`：首页
- `/apps`：应用列表 tab
- `/apps/<slug>`：应用根路由
- `/apps/<slug>/<子路由>`：应用内路由，例如 `/apps/nebula-demo/board`

子路由变化时会用 `history.replaceState` 更新父页面 URL；**tab 标题始终显示中文名称，不随子路由变化**。
刷新页面时，父框架根据 URL 中的 slug 和子路由恢复应用 tab 与 iframe 路由。

## 消息信封

```ts
{
  source: 'nebula-host' | 'nebula-app';
  version: 1;
  type: ...;
  payload: ...;
}
```

父框架 → 子应用：

- `init`：iframe `load` 后发送，包含 `appId`、`appName`、`tabId`、恢复用的 `path`
- `navigate`：要求子应用切换路由

子应用 → 父框架：

- `ready`：收到 `init` 后发送
- `route-change`：路由变化时发送 `{ path, title }`
- `auth-required`：发现未登录或会话过期时发送 `{ reason, returnTo }`

## 来源校验

父框架处理 `message` 时同时校验：

- `event.source === iframe.contentWindow`
- `event.origin === 应用 URL 的 origin`
- `isNebulaAppMessage(event.data)`

子应用只接受 `allowedHostOrigins` 白名单中的 origin（`VITE_NEBULA_HOST_ORIGIN`，开发环境默认允许
`http://localhost:5173` 和 `http://127.0.0.1:5173`），并向发起 `init` 的 origin 发消息。
所有发送都使用明确 `targetOrigin`，不使用 `'*'`；消息中不传递 Cookie、Token 或密码。

## 路由同步

1. Vue Router 的 `afterEach` 发送 `route-change`。
2. 父框架验证 path 同源后，更新浏览器地址到 `/apps/<slug>/<path>`，并保存 tab 的最近路径。
3. 切换标签、浏览器前进后退或直接刷新 URL 时，父框架从 URL 解析 slug/子路由，恢复对应 tab。
4. iframe 重新加载后，`init.payload.path` 让子应用用 `router.replace` 恢复原路由。
5. `path` 只接受与应用同源的相对路径，校验在 `apps/web/src/utils/iframe-bridge.ts`。

## 登录过期 / 统一登录

1. 子应用请求返回 401（或演示应用点击「模拟会话过期」）时，发送 `auth-required`。
2. 父框架只处理当前 iframe、正确 origin 的消息，并拼出 URL：

   ```text
   /login?redirect=/apps/<slug>/<child path>&reauth=1
   ```

3. 浏览器顶层跳转到登录页，不在 iframe 内部显示登录页。
4. `safeInternalRedirect` 只允许站内路径并拒绝 `/login`，防止开放重定向与循环。
5. 登录成功后返回 `/apps/<slug>/<child path>`，URL 路由直接恢复应用和子路由。
6. `reauth=1` 用于子应用报告过期但父会话可能仍有效的情况，避免登录页自动跳回形成 401 循环。

父站 API 客户端自己的 401 跳转也会保留当前路径作为 `redirect`。

当前 `/login` 是账号密码登录入口；若接企业 SSO，应在这里接 OIDC/SAML 提供方，使用顶层
Authorization Code + PKCE 或 BFF，不要把令牌放到 URL 或 `postMessage`。

## 涉及文件

- `packages/app-sdk/src/bridge.ts`：通用通信运行时（框架无关）
- `packages/app-sdk/src/vue.ts`：Vue Router 适配器
- `packages/app-sdk/src/messages.ts`：共享消息类型与校验
- `apps/web/src/pages/home/index.tsx`：iframe tab、URL 同步、消息监听、登录跳转
- `apps/web/src/pages/auth/login/index.tsx`：安全 `redirect` 和 `reauth=1`
- `apps/web/src/utils/iframe-bridge.ts`：同源路径校验
- `apps/demo-app/src/router.ts`、`apps/demo-app/src/bridge.ts`：演示子应用接入
