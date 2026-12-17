# Nebula Demo

一个独立的 Vue 3 + Vite 演示子应用，用于演示 Nebula 的应用 iframe 标签页体验。
不依赖 React，也不调用主系统接口；演示数据只保存在当前浏览器的 localStorage 中。

## 页面路由

- `/overview` 概览
- `/board` 任务看板
- `/notes` 笔记
- `/team` 团队

## 启动

```bash
# 仓库根目录，首次需先安装依赖
bun install
bun run dev:demo
```

访问 <http://localhost:4179>。

也可以直接进入本目录运行：

```bash
cd apps/demo-app
bun run dev
```

## 构建

```bash
cd apps/demo-app
bun run build
bun run preview
```

## 页面与交互

- 概览：统计数据、今日任务、项目进度、最近动态
- 任务看板：新建任务、拖拽换列、推进状态、删除任务
- 笔记：选择/新建/删除笔记，标题与正文自动保存
- 团队：成员卡片与状态
- 右上角可在浅色与深色主题间切换
- 侧栏底部可以一键重置演示数据

## iframe 通信

子应用在 Vue Router 的 `afterEach` 中通过 `postMessage` 把当前路由和页面标题通知 Nebula。
父框架收到后会更新浏览器 URL（`/apps/nebula-demo/<子路由>`）并保存最近路径；tab 始终显示中文名称。刷新、切换标签或重新登录后会按 URL 恢复路由。
消息类型和运行时校验在 `@workspace/contracts` 的 `iframe-bridge.ts` 中与父框架共享。

开发环境允许 `http://localhost:5173` / `http://127.0.0.1:5173` 作为父框架 origin；
生产构建可通过 `VITE_NEBULA_HOST_ORIGIN` 配置允许的 origin（多个用逗号分隔）。

嵌入 Nebula 后，侧栏底部会出现「模拟会话过期」。点击后子应用发送 `auth-required`，
父框架会顶层跳转登录页；重新登录后会回到原应用与原路由。

## 注册到 Nebula

在 Nebula 的「应用管理」中添加应用：

- 中文名称：`星云演示台`
- 英文名称（slug）：`nebula-demo`
- 地址：`http://127.0.0.1:4179`
- 图标（可选）：`http://127.0.0.1:4179/favicon.svg`

> Nebula 的应用 URL 校验不接受 `localhost`，本地注册演示应用时请使用 `127.0.0.1`。

然后在应用访问权限里授权给需要的群组。首页点击应用卡片，或从应用列表中点击应用，
即可在 Nebula 的工作区 iframe 标签页中打开它。
