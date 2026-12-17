# @workspace/app-sdk

Nebula iframe 子应用通信 SDK。核心入口不依赖框架，Vue Router 子应用可使用 `@workspace/app-sdk/vue`。

```ts
// Vue
import { createNebulaVueBridge } from '@workspace/app-sdk/vue';
const { bridge, state } = createNebulaVueBridge({
  router,
  allowedHostOrigins: ['http://localhost:5173'],
});
// 401 时
bridge.reportAuthRequired(router.currentRoute.value.fullPath);
```

父框架侧从 `@workspace/app-sdk` 导入消息类型和 `isNebulaAppMessage` 运行时校验。
消息格式、来源校验、路由同步和登录过期处理见仓库 `docs/iframe-bridge.md`。
