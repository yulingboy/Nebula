# Nebula iframe 通信协议

Nebula 工作区的应用标签页通过 `postMessage` 与 iframe 子应用通信。父框架和子应用都不得依赖直接访问对方 DOM。

共享消息类型和运行时校验位于 `packages/contracts/src/iframe-bridge.ts`。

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

- `init`：父框架在 iframe `load` 后发送，包含 `appId`、`appName`、`tabId` 和用于恢复的 `path`。
- `navigate`：父框架要求子应用切换路由时发送（目前路径恢复主要走 `init.path`）。

子应用 → 父框架：

- `ready`：收到 `init` 后发送。
- `route-change`：子应用路由变化时发送 `{ path, title }`。
- `auth-required`：子应用发现未登录或会话过期时发送 `{ reason, returnTo }`。

## 来源校验

父框架处理 `message` 事件时同时校验：

- `event.source === iframe.contentWindow`
- `event.origin === 应用 URL 的 origin`
- `isNebulaAppMessage(event.data)`

子应用只接受 `VITE_NEBULA_HOST_ORIGIN` 白名单内的父框架 origin（开发环境默认允许
`http://localhost:5173` 和 `http://127.0.0.1:5173`），并在收到 `init` 后只向该 origin 发送消息。
所有发送都使用明确的 `targetOrigin`，不使用 `'*'`。

消息里不传递 Cookie、会话 Token 或密码。

## 路由同步

1. Vue Router 的 `afterEach` 向父框架发送 `route-change`。
2. 父框架更新标签标题（如 `Nebula Demo · 任务看板`）、`document.title`，并保存标签的 `path` 和 `pageTitle`。
3. 切换标签后父框架会卸载 iframe 再重新加载；`init.payload.path` 让子应用用 `router.replace` 恢复原路由。
4. `path` 只接受与应用同源的相对路径，校验逻辑在 `apps/web/src/utils/iframe-bridge.ts`。

## 登录过期 / 统一登录

1. 子应用请求返回 401（或演示应用点击「模拟会话过期」）时，发送 `auth-required`。
2. 父框架只响应来自当前 iframe 且通过 origin/类型检查的消息。
3. 父框架拼出返回地址：

   ```text
   /login?redirect=/?open=<appId>&path=<child path>&reauth=1
   ```

4. 浏览器顶层跳转到登录页，不在 iframe 内部显示登录页。
5. 登录页用 `safeInternalRedirect` 校验 `redirect`，只允许站内路径并拒绝 `/login`，避免开放重定向和循环。
6. 登录成功后返回 `/?open=...&path=...`，首页等待应用列表加载后再激活应用标签，并恢复子路由。
7. `reauth=1` 表示子应用报告会话过期但父会话可能还在，登录页因此不会因为已有父会话直接跳回，避免 401 循环。

父站自己的 API 客户端收到 401 时，也会在跳转登录页时带上当前路径作为 `redirect`。

当前 Nebula 的 `/login` 是账号密码登录入口，可以作为统一登录页；若需要企业 SSO，应在这里接入
OIDC/SAML 提供方，使用顶层 Authorization Code + PKCE 或 BFF，不要把令牌放到 URL 或 `postMessage`。

## 涉及文件

- `packages/contracts/src/iframe-bridge.ts`：共享消息类型与校验
- `apps/web/src/pages/home/index.tsx`：iframe 标签、消息监听、路径和标题同步、登录跳转
- `apps/web/src/pages/auth/login/index.tsx`：安全 `redirect` 和 `reauth=1`
- `apps/web/src/api/client.ts`：父站普通 401 的返回地址保留
- `apps/web/src/utils/iframe-bridge.ts`：同源路径校验
- `apps/demo-app/src/router.ts`：Vue Router 路由
- `apps/demo-app/src/bridge.ts`：Vue 子应用端桥接和模拟会话过期
