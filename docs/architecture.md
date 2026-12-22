# Workspace 自托管管理平台 · 项目架构设计

> 文档版本：v1.0 | 状态：架构设计基准（待实施验证） | 日期：2026-12-16  
> 建议存放位置：`docs/architecture.md`  
> 项目暂定名称：Workspace

> **实施变更备注（2026-12-16 后续调整）**：当前代码已按后续确认调整：前端路由改用
> React Router（`routes/config.tsx` 用一份配置同时定义页面路由与菜单，`routes/index.tsx`
> 据此生成 Router；页面实现按业务域放在
> `pages/<域>/<页面>/index.tsx`，后端 `modules` 按 `access/workspace/operations`
> 三个领域聚合）；邀请功能整体移除；
> 桌面端采用固定视口，页面本身不滚动，仅表格/数据区域内部滚动。
> 下文相关章节保留为最初的架构讨论基准。

> **进一步调整（2026-12-16）**：服务集成、看板、组件管理与菜单搜索已按需求整体移除，
> 包括相关前端页面、后端模块、Prisma 模型、权限目录与迁移；权限目录调整为 24 项、
> 7 个分组。下文涉及这些功能的设计仅保留为历史讨论记录。

> **实施更新（2026-12-22）**　后台现有 13 个菜单入口，包括小组件管理。首页右上角搜索弹窗仅搜索可访问的应用。当前功能边界见 [README](../README.md)，菜单以 [路由配置](../apps/web/src/routes/config.tsx) 为准。

## 目录

- [1. 项目定位](#1-项目定位)
- [2. 技术栈](#2-技术栈)
- [3. 系统架构](#3-系统架构)
- [4. Monorepo 目录结构](#4-monorepo-目录结构)
- [5. 后台菜单与路由](#5-后台菜单与路由)
- [6. UI 与交互规范](#6-ui-与交互规范)
- [7. 身份认证与群组权限](#7-身份认证与群组权限)
- [8. 数据库设计](#8-数据库设计)
- [9. 核心业务模块](#9-核心业务模块)
- [10. Redis 设计](#10-redis-设计)
- [11. 日志与审计](#11-日志与审计)
- [12. API 设计规范](#12-api-设计规范)
- [13. 系统设置](#13-系统设置)
- [14. 安全设计](#14-安全设计)
- [15. 部署与运维](#15-部署与运维)
- [16. 测试与质量保障](#16-测试与质量保障)
- [17. 实施路线图](#17-实施路线图)
- [18. 架构决策与待验证事项](#18-架构决策与待验证事项)

## 1. 项目定位

Workspace 是一个参考 Homarr 的自托管应用管理平台，提供统一的应用入口、可配置仪表盘、组件及服务集成，并具备完整的用户、群组、权限、会话、审计及系统设置能力。

### 1.1 核心需求

- 应用统一管理与快速访问，支持图标、分类、收藏及健康检查。
- 多仪表盘、响应式拖拽布局、组件实例配置与访问授权。
- 可扩展的服务集成，第三方凭据由服务端加密管理。
- 多用户、纯群组授权、资源级访问控制和会话管理。
- 业务审计、运行日志、系统健康检查、任务管理及配置管理。
- 中文界面，参考 Homarr 的简洁内容布局与已选定的 Workspace 三段式侧边栏。
- Docker Compose 自托管部署，统一使用 Bun Workspaces 管理项目。

### 1.2 设计边界

| 项目 | 决策 |
| --- | --- |
| 架构 | Monorepo + 模块化单体，前后端分离 |
| 权限 | 群组权限 + 资源 ACL，不设置角色体系 |
| 语言 | 简体中文，不引入国际化框架 |
| 认证 | Better Auth Session Cookie，不重复建设 JWT/Passport |
| 数据 | PostgreSQL 为业务数据真实来源，Redis 为缓存及辅助存储 |
| 审计 | 自定义 AuditModule，不将第三方 nestjs-audit-log 作为核心依赖 |
| 部署 | 默认单实例自托管，保留多 API 实例扩展能力 |
| 组件 | 首版代码注册，不支持任意第三方 JavaScript 动态安装 |
| UI | Mantine + Tailwind CSS v4，不引入第二套主要 UI 组件库 |

## 2. 技术栈

### 2.1 后端

| 技术 / 包 | 用途 | 优先级 |
| --- | --- | --- |
| Bun | 包管理、Workspaces、目标运行时 | 核心 |
| NestJS + Express | HTTP API、依赖注入与模块化 | 核心 |
| TypeScript | 开发语言 | 核心 |
| Prisma ORM + `@prisma/adapter-pg` + `pg` | ORM、迁移与 PostgreSQL 连接（按 Prisma 7 方案） | 核心 |
| PostgreSQL | 持久化数据 | 核心 |
| Redis + `ioredis` | 缓存、认证辅助存储、限流 | 核心 |
| `better-auth` | 身份认证及会话 | 核心 |
| `@thallesp/nestjs-better-auth` | 社区维护的 NestJS 集成 | 需验证 |
| `nestjs-pino` + `pino` | 结构化运行日志 | 核心 |
| `nestjs-cls` | 请求上下文 | 核心 |
| `@nestjs/throttler` | API 限流 | 核心 |
| `class-validator` + `class-transformer` | DTO 校验与转换 | 核心 |
| `@nestjs/config` | 环境配置 | 核心 |
| `@nestjs/swagger` | OpenAPI 文档 | 核心 |
| `@nestjs/terminus` | 健康检查 | 核心 |
| `@nestjs/schedule` | 定时任务 | 核心 |
| `helmet` | HTTP 安全响应头 | 核心 |
| Zod | 环境配置、组件及集成动态配置验证 | 推荐 |
| BullMQ + `@nestjs/bullmq` | 异步任务、重试、队列 | 按需启用 |
| 自定义 AuditModule | 业务审计与事务内记录 | 核心 |

### 2.2 前端

| 技术 / 包 | 用途 |
| --- | --- |
| React 19 + TypeScript + Vite | SPA 与构建 |
| `@vitejs/plugin-react` | React 构建插件 |
| `@mantine/core`、`@mantine/hooks` | UI、主题、布局与 Hooks |
| `@mantine/form`、`@mantine/modals`、`@mantine/notifications` | 表单、弹窗、反馈 |
| `@mantine/spotlight`、`@mantine/dropzone`、`@mantine/dates` | 搜索、文件上传、日期控件（按需） |
| Tailwind CSS v4 + `@tailwindcss/vite` | 布局与工具类 |
| `@tanstack/react-router` | 类型安全的前端路由 |
| `@tanstack/react-query` | 服务端状态与缓存 |
| `@tanstack/react-table` | 审计及其他复杂数据表格 |
| `@tabler/icons-react` | 线性图标 |
| React Grid Layout | 仪表盘拖拽及响应式网格 |
| Zustand | 编辑器客户端状态（按需） |
| `openapi-typescript` + `openapi-fetch` | API 类型生成与调用 |
| `better-auth/react` | Better Auth React 客户端入口 |

### 2.3 工程工具

- Bun Workspaces、TypeScript、ESLint、Prettier；暂不引入 Nx/Turborepo。
- 后端 Jest / Supertest，前端 Vitest，端到端 Playwright；运行方式需验证 Bun 兼容性。
- Git、CI、Docker Compose、Nginx。
- 具体版本在初始化兼容性验证后锁定，提交 `bun.lock`；本设计不声称任何版本组合已经测试通过。

## 3. 系统架构

```mermaid
flowchart TD
    Browser[浏览器] --> Proxy[Nginx 同源入口]
    Proxy --> Web[React 19 SPA]
    Proxy --> API[NestJS API / Express]
    API --> Auth[Better Auth]
    API --> Access[Authorization 群组权限与 ACL]
    API --> Modules[业务模块]
    Modules --> Audit[AuditModule]
    Modules --> Jobs[定时任务 / 可选 BullMQ]
    Auth --> PG[(PostgreSQL)]
    Auth --> Redis[(Redis)]
    Access --> PG
    Access --> Redis
    Modules --> PG
    Modules --> Redis
    Audit --> PG
    Jobs --> Redis
    Jobs --> External[外部服务 / 内网应用]
    API --> Pino[Pino JSON stdout]
```

- 浏览器只调用 API，不访问 Prisma、Redis 或服务端认证配置。
- 业务授权统一由 AuthorizationModule 执行，资源查询必须带授权范围。
- 第三方服务访问集中于服务端集成与出站访问模块。
- 审计成功事件与重要业务修改同事务提交。
- 可先采用 REST + 轮询；实时数据确有需要时引入 SSE。

## 4. Monorepo 目录结构

```text
workspace/
├── apps/
│   ├── server/
│   │   ├── src/
│   │   │   ├── core/
│   │   │   ├── common/
│   │   │   ├── modules/
│   │   │   ├── app.module.ts
│   │   │   └── main.ts
│   │   ├── test/
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── web/
│       ├── src/
│       │   ├── app/
│       │   ├── routes/
│       │   ├── api/
│       │   ├── layouts/
│       │   ├── utils/
│       │   ├── types/
│       │   ├── features/
│       │   ├── components/
│       │   ├── widgets/
│       │   ├── hooks/
│       │   ├── stores/
│       │   └── styles/
│       ├── public/
│       ├── package.json
│       └── vite.config.ts
├── packages/
│   ├── database/          # Prisma Schema、Client、migrations
│   ├── auth/              # Better Auth 服务端配置
│   ├── redis/             # Redis Client 与存储适配器
│   ├── permissions/       # 权限常量与分类
│   ├── contracts/         # OpenAPI 生成类型与共享契约
│   ├── api-client/        # 通用 fetch 客户端与错误模型
│   ├── widgets/           # 组件定义、配置 Schema
│   ├── integrations/      # 集成定义、安全的共享类型
│   └── config/             # TS、Lint 公共开发配置
├── docker/
│   ├── api.Dockerfile
│   ├── web.Dockerfile
│   └── nginx.conf
├── scripts/
├── docs/
├── compose.yaml
├── compose.dev.yaml
├── package.json
├── tsconfig.base.json
├── bunfig.toml
├── bun.lock
├── eslint.config.mjs
├── .prettierrc
├── .env.example
└── README.md
```

根 `package.json` 设置 `private: true` 与 `workspaces: ["apps/*", "packages/*"]`，共享包依赖使用 `workspace:*`。建议统一提供 `dev`、`build`、`lint`、`typecheck`、`test`、`db:generate`、`db:migrate`、`db:seed` 命令；具体命令在初始化后实现。

### 4.1 后端模块

```text
apps/server/src/
├── core/
│   ├── config/ database/ redis/ logger/ context/
│   └── throttler/ security/
├── common/
│   ├── decorators/ guards/ interceptors/ filters/
│   └── pipes/ dto/ exceptions/ utils/
└── modules/
    ├── auth/ authorization/ users/ groups/
    ├── invitations/ sessions/ preferences/
    ├── dashboard/ boards/ apps/ categories/ favorites/
    ├── widgets/ integrations/ icons/ media/ search-engines/
    ├── audit/ logs/ settings/ system/ health/
    └── jobs/ backup/ setup/
```

业务模块包含 `module`、`controller`、`service`、`dto`，按需添加 `policy`、`repository`、`events` 与测试。简单模块直接在 Service 使用 Prisma，不强制重复封装 Repository。

### 4.2 前端组织

```text
apps/web/src/
├── app/                   # providers、client 配置、theme
├── layouts/               # AdminShell、AuthLayout 等布局
├── utils/                 # 格式化与审计标签等工具
├── types/                 # 前端数据类型
├── routes/                # 登录、仪表盘、管理后台路由
├── api/                   # 按领域封装的 API endpoint 函数
├── features/              # 各业务的 API、Hooks、表单、页面
├── components/
│   ├── common/            # 通用 UI 与反馈状态
│   └── authorization/     # PermissionGate、PermissionCheckbox
├── widgets/               # 各组件渲染实现与 registry
├── hooks/
├── stores/
└── styles/                # CSS layers、全局主题样式
```

公共的 `@workspace/api-client` 位于 `packages/api-client`，提供 fetch 封装和 `createApiClient` 工厂，供当前 Web 及后续前端项目复用。Web 的 `apps/web/src/api` 继续按 `auth / access / workspace / system` 领域分组，页面只从 `@/api` 导入语义化请求函数。Web 在 `apps/web/src/api/client.ts` 配置 `onError` 拦截器：写操作错误统一 toast，401 统一跳转登录；GET 查询错误由页面 `ErrorState` 展示，避免重复提示。`database`、`auth`、`redis` 仅供服务端使用；`integrations` 的实际外部调用及凭据解密不得从浏览器可见入口导出。前端不引入 locales 或 i18next。

## 5. 后台菜单与路由

以用户选定的三段式 Workspace 侧边栏为最终导航基准。去掉角色管理，保留独立权限管理入口用于系统权限查询、应用功能权限点维护和权限诊断，实际分配由群组及资源页面完成。

```text
Workspace
│
├── 工作空间
│   ├── 仪表盘
│   ├── 应用管理
│   ├── 图标管理
│   └── 小组件
│
├── 访问控制
│   ├── 用户管理
│   ├── 群组管理
│   ├── 权限管理
│   └── 会话管理
│
└── 系统管理
    ├── 审计日志
    ├── 系统日志
    ├── 系统状态
    ├── 任务管理
    └── 系统设置
```

| 分组 | 菜单 | 前端路由 | 后端模块 | Tabler 图标建议 |
| --- | --- | --- | --- | --- |
| | 首页 | `/` | AppsModule | — |
| 工作空间 | 后台概览 | `/admin` | DashboardModule | IconLayoutDashboard |
| | 应用管理 | `/admin/apps` | AppsModule | IconAppWindow |
| | 图标管理 | `/admin/icons` | IconsModule | IconPhoto |
| | 小组件 | `/admin/widgets` | HomeWidgetsModule | IconLayoutGrid |
| 访问控制 | 用户管理 | `/admin/users` | UsersModule | IconUsers |
| | 群组管理 | `/admin/groups` | GroupsModule | IconHierarchy |
| | 权限管理 | `/admin/permissions` | AuthorizationModule | IconKey |
| | 会话管理 | `/admin/sessions` | SessionsModule | IconDeviceDesktop |
| 系统管理 | 审计日志 | `/admin/audit-logs` | AuditModule | IconClipboardList |
| | 系统日志 | `/admin/system-logs` | LogsModule | IconLogs |
| | 系统状态 | `/admin/system-status` | HealthModule | IconActivity |
| | 任务管理 | `/admin/jobs` | JobsModule | IconClock |
| | 系统设置 | `/admin/settings` | SettingsModule | IconSettings |

细分页面不增加一级菜单：用户邀请归入用户管理；分类与收藏归入应用管理；看板列表与编辑归入仪表盘；媒体资源归入图标管理或相关资源选择器；备份恢复归入系统设置。

前端菜单由共享权限定义控制显隐；路由守卫与按钮权限仅改善用户体验，不代替后端授权。

## 6. UI 与交互规范

### 6.1 视觉方向

参考前面提供的 Homarr 应用页面截图及 Workspace 侧边栏截图：固定顶部导航、分组侧边栏、线性图标、浅色边框、居中窄内容、紧凑列表、充足留白。避免大面积渐变、厚重阴影和不必要的统计卡片。

| 设计项 | 建议值 |
| --- | --- |
| 侧边栏宽度 / 折叠宽度 | 240px / 64px |
| 顶部导航高度 | 48px |
| 菜单行高 / 间距 | 38px / 4px |
| 菜单字号 / 分组标题字号 | 14px / 12px |
| 菜单图标尺寸 / 线宽 | 18px / 1.75px |
| 圆角 | 6px |
| 主色 | `#ED4B50` |
| 浅色选中背景 | `#FDEEEE` |
| 浅色背景 / 次级背景 | `#FFFFFF` / `#F8F9FA` |
| 主文字 / 次级文字 | `#212529` / `#868E96` |
| 边框 | `#E9ECEF` |
| 页面标题 | 28px |
| 普通内容区 | 最大宽度 800px |
| 数据表格区 | 最大宽度 1280px |
| 看板编辑器 | 全宽 |
| 主题模式 | 浅色 / 深色 / 跟随系统 |

以上数值是设计建议，不是 Homarr 源码的精确参数。浅色文字与主色按钮的文字对比度须实际检查，必要时加深颜色；键盘焦点及状态不能仅依赖颜色。

### 6.2 页面布局

- `AppShell`：顶部品牌、搜索、主题切换、用户头像；左侧分组菜单可折叠，小屏改为抽屉；内容区滚动。
- `PageContainer`：compact（800px）、wide（1280px）、fluid（全宽）。
- `PageHeader`：面包屑、标题、描述、右侧主操作按钮。
- `EntityList`：应用、集成、组件及群组列表；图标、名称、次级描述、状态、编辑及删除操作。
- `DataTable`：用户、会话、审计、系统日志、任务；服务端搜索、筛选、分页与排序。
- 表单使用 Mantine Form，简单操作使用 Modal，复杂编辑使用独立详情页或 Drawer；删除及敏感操作须确认。
- 所有页面应具备加载、空数据、失败、无权限状态。

### 6.3 Mantine 与 Tailwind CSS v4

Mantine 负责组件、主题、表单、弹窗与交互；Tailwind 负责 Flex/Grid、间距、响应式及自定义布局。避免重复定义暗黑模式，统一使用 Mantine CSS 变量。建议不引入 Tailwind Preflight，按需引入其他 Mantine 包的 layer 样式。

```css
@layer theme, base, mantine, components, utilities;
@import "tailwindcss/theme.css" layer(theme);
@import "@mantine/core/styles.layer.css";
@import "tailwindcss/utilities.css" layer(utilities);

@theme inline {
  --color-background: var(--mantine-color-body);
  --color-foreground: var(--mantine-color-text);
  --color-primary: var(--mantine-primary-color-filled);
}
```

以上是样式入口示意；在最终选定 Mantine 版本中检查各子包样式入口及 layer 顺序。

## 7. 身份认证与群组权限

### 7.1 Better Auth 职责

使用 Session Cookie 管理登录、退出、密码、账号及会话；OAuth、双因素认证按需求启用。Better Auth 路由保留 `/api/auth/*`。初期采用 Express 集成，不使用 Passport/JWT，不将 Organization 插件作为群组模型。

- 默认关闭公开注册，首次启动通过受保护的初始化流程创建管理员（建议默认安全策略）。
- 管理员邀请用户，邀请具有有效期、一次性使用及绑定邮箱等约束。
- Session 支持查询、撤销、强制下线；封禁用户后撤销会话并拒绝后续认证。
- 如启用 Better Auth Admin 插件，必须限制其管理接口、避免独立角色语义与业务群组权限冲突；首版优先不启用，验证所需会话及账号管理 API 后确定实现。
- Better Auth 模型由实际启用插件生成，统一通过 Prisma Migrate 管理。

### 7.2 群组模型

```mermaid
erDiagram
    USER ||--o{ GROUP_MEMBER : joins
    GROUP ||--o{ GROUP_MEMBER : contains
    GROUP ||--o{ GROUP_PERMISSION : grants
    GROUP ||--o{ BOARD_GROUP_ACCESS : grants
    BOARD ||--o{ BOARD_GROUP_ACCESS : receives
    GROUP ||--o{ APP_GROUP_ACCESS : grants
    APP ||--o{ APP_GROUP_ACCESS : receives
    GROUP ||--o{ INTEGRATION_GROUP_ACCESS : grants
    INTEGRATION ||--o{ INTEGRATION_GROUP_ACCESS : receives
```

不创建 `Role`、`UserRole`、`GroupRole`、`RolePermission`，不提供角色 CRUD。系统权限标识在代码中注册；应用功能权限点保存在 `app_permission_points` 数据表并由权限管理页维护，`GroupPermission` 存储群组与权限字符串的关系（系统权限及应用权限点共用）。

| 内置群组 | 说明 |
| --- | --- |
| Administrators | 系统管理员，拥有全部已定义系统权限；不可删除 |
| Members | 普通用户，默认基础权限；不可删除 |
| Guests | 匿名访问的虚拟群组，仅在显式公开资源时适用；不是实际用户成员关系 |
| 自定义群组 | 管理员按授权范围配置权限及成员 |

系统群组使用不可变 `systemKey` 识别。禁止移除、封禁或删除最后一个有效管理员；并发变更须在事务内串行化检查，而不是仅依赖事前查询。

### 7.3 权限定义

采用 `resource:action` 形式。以下是首版建议权限目录，实际实现应在共享包中集中维护并为每项定义中文名称、描述、分组及依赖关系。

| 资源 | 建议权限 |
| --- | --- |
| 看板 | `board:list`, `board:create`, `board:manage-all` |
| 应用 | `app:list`, `app:create`, `app:manage-all` |
| 组件 | `widget:use`, `widget:manage` |
| 集成 | `integration:list`, `integration:create`, `integration:manage-all`, `integration:execute` |
| 图标 | `icon:read`, `icon:manage` |
| 用户 | `user:read`, `user:manage`, `user:invite` |
| 群组 | `group:read`, `group:manage`, `group:assign-members`, `group:assign-permissions` |
| 权限查询 | `permission:read` |
| 会话 | `session:read`, `session:revoke` |
| 审计 | `audit:read`, `audit:export` |
| 系统日志 | `log:read` |
| 系统状态 | `system:read` |
| 任务 | `job:read`, `job:manage` |
| 设置 | `settings:read`, `settings:update` |
| 备份 | `backup:manage` |

### 7.4 授权规则

1. 先校验会话、账号状态；默认拒绝，未知权限标识不放行。
2. 用户拥有多个群组时，合并群组允许权限；首版不引入显式 DENY。
3. 全局权限决定功能是否可用，资源 ACL 决定具体对象是否可访问；`manage-all` 仅覆盖对应领域的资源限制，不跨领域授权。
4. 对适用资源设 `VIEW`、`EDIT`、`MANAGE` 等级；集成执行等敏感操作仍须独立检查明确权限。
5. 看板所有者可在具备相关全局功能权限的前提下管理自己的看板；首版资源授权主体为群组，不引入单用户 ACL。
6. 公开看板仅允许显式公开的安全内容；不能自动继承应用、集成的私有数据访问权限。
7. 列表、搜索、计数、导出、详情、修改均执行服务端授权；在数据库查询阶段应用资源访问过滤，不能查询后仅靠前端过滤。
8. 委派群组权限、成员变更与资源授权均须防止权限提升；不得通过把用户加入更高权限群组绕过授权检查。
9. 群组及资源授权变更写入审计，并失效对应缓存；敏感操作校验权威数据，权限存储不可用时拒绝授权。

### 7.5 NestJS 授权实现

建议提供 `@RequirePermissions(...)`、`PermissionGuard`、`AuthorizationService`、资源级 Policy。认证 Guard 先执行，业务权限 Guard 后执行，Service 内进行具体资源授权和并发安全检查。

```typescript
// 示例接口，需在实现阶段定义装饰器和类型。
@RequirePermissions('app:create')
@Post()
create(@Body() dto: CreateAppDto, @CurrentUser() user: AuthUser) {
  return this.appsService.create(dto, user.id);
}
```

```typescript
await this.authorization.assertCanAccess({
  userId,
  resourceType: 'APP',
  resourceId: appId,
  action: 'update',
});
```

权限管理页面只保留权限点管理：左侧应用列表、右侧权限点表格，支持按应用 → 模块 → 权限点维护功能权限。群组详情提供成员、权限两个 Tab，权限授权按应用折叠、支持搜索和整组选择；资源详情负责具体资源授权编辑。

## 8. 数据库设计

### 8.1 表规划

| 领域 | 数据表 | 说明 |
| --- | --- | --- |
| 认证 | `users`, `sessions`, `accounts`, `verifications` | Better Auth 生成并适配命名 |
| 用户 | `user_preferences`, `invitations` | 主题偏好、邀请 |
| 群组 | `groups`, `group_members`, `group_permissions` | 纯群组授权 |
| 看板 | `boards`, `board_layouts`, `board_group_access` | 看板、断点布局、ACL |
| 应用 | `apps`, `categories`, `app_group_access`, `app_favorites` | 应用资源与收藏 |
| 组件 | `widget_instances` | 配置及关联资源 |
| 集成 | `integrations`, `integration_credentials`, `integration_group_access` | 配置、密文、ACL |
| 图标 | `media_assets` | 内置映射或自定义上传元数据 |
| 搜索 | `search_engines` | 可选搜索引擎配置 |
| 日志 | `audit_logs` | 业务审计，不把运行日志默认全部写入 PG |
| 设置 | `system_settings` | 白名单配置 |
| 任务 | `job_executions` | 任务执行记录 |

### 8.2 Prisma Schema 组织

```text
packages/database/
├── prisma.config.ts
├── prisma/
│   ├── schema/
│   │   ├── schema.prisma
│   │   ├── auth.prisma
│   │   ├── group.prisma
│   │   ├── user.prisma
│   │   ├── app.prisma
│   │   ├── board.prisma
│   │   ├── widget.prisma
│   │   ├── integration.prisma
│   │   ├── media.prisma
│   │   ├── audit.prisma
│   │   ├── setting.prisma
│   │   └── job.prisma
│   ├── migrations/
│   └── seed/
└── src/
```

### 8.3 核心群组模型示例

以下 Prisma 片段为设计参考，不是完整可迁移 Schema；`User`、`Board` 等模型及反向关系、Better Auth ID 类型、实际表映射需在生成完整 Schema 时补齐。

```prisma
enum GroupType {
  SYSTEM
  CUSTOM
}

model Group {
  id          String            @id @default(uuid())
  name        String            @unique
  systemKey   String?           @unique
  description String?
  color       String?
  type        GroupType         @default(CUSTOM)
  members     GroupMember[]
  permissions GroupPermission[]
  boardAccess BoardGroupAccess[]
  createdAt   DateTime          @default(now())
  updatedAt   DateTime          @updatedAt

  @@map("groups")
}

model GroupMember {
  groupId   String
  userId    String
  group     Group    @relation(fields: [groupId], references: [id], onDelete: Cascade)
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())

  @@id([groupId, userId])
  @@index([userId])
  @@map("group_members")
}

model GroupPermission {
  groupId    String
  permission String
  group      Group  @relation(fields: [groupId], references: [id], onDelete: Cascade)

  @@id([groupId, permission])
  @@map("group_permissions")
}

enum BoardAccessLevel {
  VIEW
  EDIT
  MANAGE
}

model BoardGroupAccess {
  boardId String
  groupId String
  level   BoardAccessLevel
  board   Board @relation(fields: [boardId], references: [id], onDelete: Cascade)
  group   Group @relation(fields: [groupId], references: [id], onDelete: Cascade)

  @@id([boardId, groupId])
  @@index([groupId])
  @@map("board_group_access")
}
```

应用和集成使用各自的 ACL 表与合适的访问等级。避免用无外键的通用多态 ACL 替代所有关联表。

### 8.4 业务核心字段

| 模型 | 建议字段 |
| --- | --- |
| App | id, name, description, url, iconId, categoryId, healthCheckConfig, createdAt, updatedAt |
| Board | id, name, slug, ownerId, visibility, themeConfig, revision, createdAt, updatedAt |
| BoardLayout | id, boardId, breakpoint, layout JSON；boardId + breakpoint 唯一 |
| WidgetInstance | id, boardId, type, config JSON, configVersion, appId?, integrationId?, createdAt, updatedAt |
| Integration | id, name, type, config JSON, configVersion, enabled, createdAt, updatedAt |
| IntegrationCredential | integrationId, encryptedValue, nonce, authTag, keyVersion, updatedAt |
| MediaAsset | id, storageKey, mimeType, size, originalName, createdAt |
| UserPreference | userId, themeMode, defaultBoardId, timeZone 等 |
| JobExecution | id, jobName, status, startedAt, finishedAt, errorSummary |

业务字段为设计建议；时间统一保存 UTC，显示采用用户时区。为高频查询、外键及唯一业务标识建立索引；配置使用 JSONB 并由版本化 Schema 校验。看板布局保存采用 revision 乐观并发控制，避免覆盖其他编辑者修改。

## 9. 核心业务模块

### 9.1 仪表盘与看板

系统概览、看板列表、创建与复制、删除、编辑、默认看板、共享权限、拖拽布局、移动端适配。看板编辑使用 React Grid Layout；按屏幕断点保存布局。组件位置引用稳定的组件实例 ID，布局更新必须校验归属及尺寸。

### 9.2 应用管理

采用 Homarr 风格的紧凑列表：图标、应用名称、URL、编辑、删除；顶部搜索和新建按钮，底部分页。支持分类、排序、收藏、启停健康检查与群组授权。服务健康数据存 Redis，不频繁更新应用配置表。删除被引用应用前提示影响，按明确策略解除引用或拒绝删除。

### 9.3 组件管理

区分组件定义与组件实例。定义由代码注册并包含类型、名称、描述、分类、图标、配置版本、默认配置、尺寸约束、所需权限及集成要求。实例只保存配置与业务关联，动态数据由 API 获取。

```typescript
export interface WidgetDefinition<TConfig> {
  type: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  configVersion: number;
  defaultSize: { w: number; h: number };
  minSize: { w: number; h: number };
  defaultConfig: TConfig;
  requiredPermissions: string[];
  requiresIntegration: boolean;
}
```

首版建议预置应用入口、时钟、日期、文本、Markdown、服务状态；后续增加天气、RSS、系统资源、Docker、媒体服务及受限制的 iframe。组件配置通过共享 Schema 校验；组件类型升级应支持旧配置迁移。

### 9.4 服务集成

集成用于连接外部 API，与应用快捷入口保持独立。支持连接配置、凭据加密、连接测试、启用禁用、群组 ACL、缓存及错误反馈。可逐步支持 Portainer、Jellyfin、Plex、Home Assistant 等。优先支持只读能力，控制类操作需独立授权并记录审计。

### 9.5 图标管理

支持内置图标、外部图标引用、自定义上传、搜索与预览。首版建议使用持久化本地文件卷及 `media_assets` 元数据。对 SVG 使用安全净化或拒绝不可信 SVG；校验文件类型、实际内容、大小及存储路径。禁止任意服务器路径读写。

### 9.6 用户、群组、权限、会话

- 用户：列表、搜索、邀请、编辑、封禁、删除、所属群组、账号状态。
- 群组：基础信息、成员、权限；内置群组受到保护。
- 权限：权限目录、群组矩阵、用户有效权限、资源授权诊断。
- 会话：登录设备、IP、创建与过期时间、撤销；不返回原始 token。

### 9.7 系统管理

- 审计日志：操作人、行为、对象、结果、时间、Request ID、脱敏变更详情、筛选导出。
- 系统日志：按级别、时间、请求 ID 查询；需要明确受保护的日志读取后端，不能假定 Pino stdout 自动具备历史查询能力。
- 系统状态：API、PostgreSQL、Redis、运行时间、资源使用、构建版本及外部服务状态；敏感详情仅管理员可见。
- 任务管理：任务名称、计划、状态、最后执行时间、错误摘要、手动触发；BullMQ 在需要可靠异步任务时启用。
- 系统设置：统一配置入口，按类别组织，不扩展额外一级菜单。

## 10. Redis 设计

### 10.1 Key 规范

使用项目及环境前缀隔离，例如 `workspace:prod:`。以下省略该前缀。

| Key | 用途 | TTL 建议 |
| --- | --- | --- |
| `auth:*` | Better Auth 辅助存储 | 由 Better Auth 决定 |
| `permission:user:{id}:{version}` | 有效权限缓存 | 300 秒 |
| `app:status:{id}` | 应用健康状态 | 60 秒 |
| `widget:data:{id}:{scope}` | 组件数据缓存 | 按组件配置 |
| `integration:data:{id}:{scope}` | 集成缓存 | 30–300 秒 |
| `settings:global` | 系统设置缓存 | 600 秒 |
| `throttle:*` | 限流计数 | 按窗口 |
| `lock:job:{name}` | 定时任务锁 | 按任务，支持安全续租 |
| `bull:*` | 可选任务队列 | 由 BullMQ 管理 |

缓存不得成为授权依据本身。若响应随用户或授权范围变化，缓存 Key 必须区分 scope，读取前仍须检查权限。

### 10.2 Better Auth 辅助存储

使用 `secondaryStorage` 对接 Redis；建议保留数据库 Session 记录，禁用 Cookie Session 缓存，以便实施会话管理与撤销。

```typescript
// Better Auth 配置片段；非完整配置，需按锁定版本验证。
session: {
  storeSessionInDatabase: true,
  expiresIn: 60 * 60 * 24 * 7,
  updateAge: 60 * 60 * 24,
  cookieCache: { enabled: false },
},
rateLimit: {
  enabled: true,
  storage: 'secondary-storage',
  window: 60,
  max: 100,
},
```

数据库保留 Session 不代表 Redis 故障时认证一定自动回退；实际恢复、撤销及故障行为必须通过集成测试验证。会话管理使用 Better Auth 支持的 API，不直接篡改其会话表来替代撤销操作。

### 10.3 权限缓存与失效

群组权限、成员关系及资源授权改变后，在 PostgreSQL 事务内更新相应授权版本；缓存使用版本化 Key。首版可对敏感操作直接查询数据库，普通访问读取已确认版本的缓存。失效通知可在提交后发送，不能只依赖 Redis Pub/Sub 或 TTL 保证即时撤权。

Redis 不可用时，业务缓存可回源；身份认证或限流等安全功能不得因 Redis 故障而静默放行。限流存储应使用原子计数/脚本并验证窗口边界。

### 10.4 限流默认值

| 类型 | 初始建议 |
| --- | --- |
| 普通业务 API | 120 次/分钟 |
| 登录 | 5 次/分钟 |
| 注册（若开启） | 3 次/分钟 |
| 密码重置 | 3 次/分钟 |
| 文件上传 | 20 次/分钟 |
| 集成连接测试 | 10 次/分钟 |
| 审计导出 | 5 次/分钟 |

认证限流由 Better Auth 单独配置路由策略，不能依赖业务 Controller 的 ThrottlerGuard。业务 API 采用 Redis 存储的 Throttler；可信代理 IP 与用户标识需正确处理。数值为初始建议，按使用情况调整。

生产环境如同时承载认证、限流、可淘汰缓存、BullMQ，应评估隔离 Redis 实例，尤其避免可淘汰缓存策略影响会话和队列可靠性；仅使用不同逻辑 DB 不会隔离内存淘汰策略。

## 11. 日志与审计

### 11.1 职责分离

| 维度 | Pino 运行日志 | 自定义审计日志 |
| --- | --- | --- |
| 用途 | 请求、错误、性能与排障 | 业务操作、安全追踪、变更记录 |
| 存储 | JSON stdout / 日志采集后端 | PostgreSQL |
| 上下文 | requestId、级别、模块、耗时 | 操作人、资源、行为、结果、前后差异 |
| 生命周期 | 日志轮转与保留 | 单独的保留及合规策略 |
| 修改 | 由日志基础设施控制 | 普通业务账号禁止修改 |

系统日志菜单首版可读取受控的有限日志缓冲或接入专用日志存储。若尚未实现持久化查询，界面明确标注可用范围；不直接挂载 Docker Socket 来读取日志。

### 11.2 是否使用 nestjs-audit-log

结论：审计必须实现，首版采用自定义 `AuditModule`。第三方包可在未来评估，但需满足 Bun、Prisma 事务、Better Auth 事件、字段脱敏及权限控制要求，不能只依赖 HTTP 拦截器记录业务修改。

```text
modules/operations/audit/
├── audit.module.ts
├── audit.controller.ts
├── audit.service.ts
├── audit.repository.ts
├── audit.interceptor.ts
├── audit.sanitizer.ts
├── audit.constants.ts
├── decorators/audit.decorator.ts
├── dto/query-audit.dto.ts
└── types/audit-event.type.ts
```

- CLS 提供操作人、IP、User-Agent、Request ID 上下文。
- Service 负责业务前后快照、成功事件及事务内写入。
- Interceptor/Guard 相关错误处理负责适当的拒绝、失败事件；避免与 Service 重复记录。
- Better Auth Hooks 负责认证相关事件，具体事件覆盖及提交时机需要测试。
- 成功审计与重要业务变更同事务；失败记录在业务回滚后独立写入，写入失败产生运行告警。
- 不将核心成功审计交给 Redis 异步队列作为唯一保存路径。

### 11.3 AuditLog 模型示例

```prisma
enum AuditStatus {
  SUCCESS
  FAILURE
  DENIED
}

model AuditLog {
  id           String      @id @default(uuid())
  actorId      String?
  actorName    String?
  actorType    String
  action       String
  resourceType String
  resourceId   String?
  resourceName String?
  status       AuditStatus
  description  String?
  before       Json?
  after        Json?
  metadata     Json?
  ipAddress    String?
  userAgent    String?
  requestId    String?
  createdAt    DateTime    @default(now())

  @@index([actorId, createdAt])
  @@index([resourceType, resourceId])
  @@index([action, createdAt])
  @@index([status, createdAt])
  @@index([createdAt])
  @@map("audit_logs")
}
```

保存操作人和资源名称快照，避免实体删除后无法识别。IP 和 User-Agent 属于受保护数据，查询和保留应遵守最小必要原则。使用字段白名单生成快照，不记录密码、Cookie、Session Token、API Key、OAuth Token 或解密后的凭据。

```typescript
// 事务示例：授权和安全快照逻辑须由实际 Service 实现。
return this.prisma.$transaction(async (tx) => {
  await this.authorization.assertAppUpdateInTransaction(tx, userId, id);
  const before = await tx.app.findUniqueOrThrow({ where: { id } });
  const after = await tx.app.update({ where: { id }, data: dto });
  await this.audit.record({
    action: 'app.update', resourceType: 'APP', resourceId: id,
    actorId: userId, status: 'SUCCESS',
    before: toSafeAppSnapshot(before), after: toSafeAppSnapshot(after),
  }, tx);
  return after;
});
```

必审计事件：登录成功/失败、退出、用户封禁、会话撤销、群组成员及权限变更、资源授权、应用及看板修改、集成凭据更新（仅记录发生变更）、系统设置、审计导出、备份恢复。审计保留及清理仅允许独立受控任务，清理操作另行留痕；普通 API 不提供更新或删除审计接口。

## 12. API 设计规范

- Better Auth：`/api/auth/*`；业务：`/api/v1/*`。
- 使用 REST + Swagger/OpenAPI；前端通过生成类型与 TanStack Query 调用。
- 全局 DTO 校验建议 `whitelist: true`、`forbidNonWhitelisted: true`、`transform: true`，对数值及日期做明确转换。
- 业务分页统一 `page`、`pageSize`、`search`、允许的排序字段；审计大数据量可采用游标分页。
- 成功响应使用资源 DTO，分页返回 `items` 与 `pagination`；错误统一含 `statusCode`、`code`、`message`、`requestId`，不包装 Better Auth 自身响应。
- 生产错误不暴露堆栈、数据库连接地址或密钥；禁止未经筛选直接返回 ORM 实体。

| 方法 | 接口 | 用途 |
| --- | --- | --- |
| GET | `/api/v1/dashboard` | 系统概览（按权限过滤） |
| GET / POST | `/api/v1/apps` | 应用列表 / 创建 |
| GET / PATCH / DELETE | `/api/v1/apps/:id` | 应用详情 / 修改 / 删除 |
| GET | `/api/v1/apps/:id/status` | 应用健康状态 |
| PUT | `/api/v1/apps/:id/access` | 应用群组授权 |
| GET / POST | `/api/v1/boards` | 看板列表 / 创建 |
| PUT | `/api/v1/boards/:id/layout` | 保存布局（含 revision） |
| POST | `/api/v1/boards/:id/widgets` | 添加组件实例 |
| PUT | `/api/v1/boards/:id/access` | 看板群组授权 |
| GET | `/api/v1/widgets/definitions` | 组件定义列表 |
| PATCH / DELETE | `/api/v1/widgets/:id` | 修改 / 删除组件实例 |
| GET / POST | `/api/v1/integrations` | 集成列表 / 创建 |
| POST | `/api/v1/integrations/:id/test` | 测试连接 |
| PUT | `/api/v1/integrations/:id/access` | 集成群组授权 |
| GET / POST | `/api/v1/icons` | 图标列表 / 上传 |
| GET | `/api/v1/users` | 用户列表 |
| GET | `/api/v1/users/me` | 当前用户 |
| PATCH | `/api/v1/users/:id` | 修改用户 |
| POST | `/api/v1/invitations` | 创建邀请 |
| GET / POST | `/api/v1/groups` | 群组列表 / 创建 |
| PUT | `/api/v1/groups/:id/members` | 更新成员 |
| PUT | `/api/v1/groups/:id/permissions` | 更新权限 |
| GET | `/api/v1/permissions` | 权限定义 |
| GET | `/api/v1/users/me/permissions` | 当前用户有效权限 |
| GET | `/api/v1/users/:id/permissions` | 管理员查询指定用户有效权限 |
| GET / DELETE | `/api/v1/sessions` / `/api/v1/sessions/:id` | 查询 / 撤销授权范围内的会话 |
| GET | `/api/v1/audit-logs` | 审计列表 |
| GET | `/api/v1/audit-logs/:id` | 审计详情 |
| GET | `/api/v1/audit-logs/export` | 审计导出 |
| GET | `/api/v1/system-logs` | 运行日志查询（取决于日志后端） |
| GET | `/api/v1/system/health` | 系统状态 |
| GET | `/api/v1/jobs` | 任务列表 |
| POST | `/api/v1/jobs/:id/run` | 触发允许执行的任务 |
| GET / PATCH | `/api/v1/settings` | 查询 / 修改授权范围内的设置 |

路由为设计基准，尚非已运行的 API 契约。具体 DTO、状态码、幂等与并发策略在各模块实施时完善。

## 13. 系统设置

系统设置内部采用 Tabs 或二级导航，不在一级侧边栏继续展开。

| 分类 | 配置内容 |
| --- | --- |
| 常规设置 | 系统名称、Logo、站点地址 |
| 外观设置 | 主色、默认主题、背景 |
| 认证设置 | 注册、登录、密码策略、OAuth |
| 安全设置 | 会话期限、限流、安全策略 |
| 看板设置 | 默认看板、刷新频率、公开访问 |
| 邮件设置 | SMTP、邮件模板 |
| 存储设置 | 文件存储及上传限制 |
| 日志设置 | 日志级别、审计保留期限 |
| 备份恢复 | 备份策略、导入导出 |
| 关于系统 | 版本、构建信息 |

配置按三层管理：基础设施环境变量（数据库、密钥、端口）、系统级 PostgreSQL 设置、用户级 UserPreference。每个系统配置项必须在代码中定义 Key、类型、默认值、校验及敏感性；不接受任意 Key-Value 写入。秘密值不通过设置查询接口返回。

```prisma
model SystemSetting {
  key         String   @id
  value       Json
  description String?
  updatedBy   String?
  updatedAt   DateTime @updatedAt

  @@map("system_settings")
}
```

需重启才生效的配置在 UI 明确提示；Better Auth 运行时配置是否支持动态修改需验证，不应假定所有认证参数可热更新。

## 14. 安全设计

| 安全领域 | 设计措施 |
| --- | --- |
| 认证 | Better Auth Session、HTTPS、HttpOnly Cookie、安全 Cookie 属性、可信来源 |
| CSRF | 校验 Origin，保护状态变更请求；不能仅依赖 CORS 或 SameSite |
| 权限 | 全局群组权限 + 资源 ACL、默认拒绝、防越权与防权限提升 |
| 参数 | DTO 白名单、动态配置 Schema、响应 DTO |
| 限流 | Redis Throttler + Better Auth 独立认证限流 |
| XSS | React 默认转义、Markdown/HTML 净化、CSP、限制 iframe 来源 |
| SSRF | 出站目标白名单、可信内网范围、端口及协议约束、DNS 与重定向校验 |
| 凭据 | AES-256-GCM 加密，主密钥与数据库分离，版本化密钥轮换 |
| 日志 | Pino redact、审计字段白名单、禁止输出密钥及原始 token |
| 文件 | 大小和内容类型校验、安全文件名、路径隔离、SVG 净化 |
| 并发 | 管理员保护、权限变更事务、看板 revision |
| 网络 | 数据库及 Redis 不直接对外开放、可信代理配置 |

### 14.1 SSRF 与内网访问

系统必须能连接用户授权的内网服务，不能简单禁止所有私有地址。应由授权管理员配置允许访问的服务或网段，普通用户不得以 URL 参数任意发起服务器端请求。禁止访问云元数据服务、未授权地址及端口；解析和连接时检查目标 IP，重定向每跳重新校验，防止 DNS 重绑定。设置请求超时、响应体上限及并发限制，必要时通过网络层 egress 策略约束。

### 14.2 凭据管理

第三方 API Key、Token、密码、SMTP 凭据均不得明文返回客户端。服务端加密存储，每次加密使用安全随机且不重复的 nonce，记录密钥版本与认证标签；密钥由环境变量或秘密管理服务注入。配置更新、连接测试和集成执行需独立授权。

### 14.3 安全初始化

首次安装通过一次性、限时且受保护的初始化流程创建管理员与系统群组；初始化完成后关闭入口。禁止使用公开默认密码。初始化和最后管理员保护必须有数据库级并发控制。生产环境关闭或保护 Swagger、调试接口及详细错误响应。

## 15. 部署与运维

### 15.1 Docker Compose 拓扑

| 服务 | 职责 | 网络 / 持久化 |
| --- | --- | --- |
| web | Nginx 静态资源及同源代理 | 唯一对外入口，HTTPS 由本身或可信上游提供 |
| api | NestJS + Bun 目标运行时 | 内部网络，媒体文件卷（如使用本地存储） |
| postgres | PostgreSQL | 内部网络，数据库卷 |
| redis | Redis | 内部网络，认证数据按策略持久化 |
| migrate | Prisma Migrate Deploy / seed | 一次性受控任务，成功后再启动 API |
| worker（可选） | BullMQ 消费者 | 内部网络，按需独立进程 |

Nginx 路由：`/` 提供 React SPA（含路由回退），`/api/auth/*` 与 `/api/v1/*` 转发 NestJS；`/api/docs` 受限访问；媒体文件通过受授权的 API 或受控媒体端点提供。不得把所有私有媒体直接暴露成公开静态目录。

### 15.2 环境变量建议

```dotenv
NODE_ENV=production
PORT=3000
APP_URL=https://workspace.example.com
DATABASE_URL=postgresql://<user>:<password>@postgres:5432/workspace
REDIS_URL=redis://:<password>@redis:6379
BETTER_AUTH_URL=https://workspace.example.com
BETTER_AUTH_SECRET=<generate-a-strong-random-secret>
INTEGRATION_ENCRYPTION_KEY=<base64-encoded-32-byte-key>
LOG_LEVEL=info
MEDIA_STORAGE_PATH=/data/media
```

以上为 `.env.example` 模板，尖括号为占位符，不可直接部署。禁止提交真实凭据；生产环境的代理信任、TLS 及密钥管理按实际部署配置。

### 15.3 运维要求

- 提供 liveness 与 readiness 检查；就绪状态检查 PostgreSQL、Redis 等必要依赖。
- 容器使用非 root 用户、适当资源限制、优雅关闭与重启策略。
- 发布前备份，生产执行 `prisma migrate deploy`，不使用 `migrate dev` 或直接 `db push` 替代版本化迁移。
- 备份 PostgreSQL、媒体文件及加密主密钥（安全分离存储），定期验证恢复；Redis 是否备份取决于其中数据的用途及恢复策略。
- 结构化日志配置轮转及容量限制；数据库审计保留策略独立管理。
- 初期保持单 API 实例；扩展多实例前验证共享会话、限流、缓存失效、任务互斥及上传存储一致性。

## 16. 测试与质量保障

| 测试层级 | 重点 |
| --- | --- |
| 单元测试 | 权限合并、ACL、校验、审计脱敏、组件配置 |
| 集成测试 | PostgreSQL 迁移、Redis、Better Auth 会话、事务回滚、限流 |
| API 测试 | CRUD、未登录、无权限、跨群组访问、输入验证、错误结构 |
| E2E | 初始化、登录、邀请、群组授权、应用 CRUD、看板拖拽、审计查询 |
| 安全回归 | 越权、权限提升、最后管理员、撤权竞争、CSRF、SSRF、敏感日志 |
| UI | 响应式、深浅色、键盘操作、错误与空状态 |
| 部署 | Compose 全新启动、迁移、重启、故障恢复、备份还原 |

### 16.1 首要兼容性验证（开工前）

- [ ] Bun Workspaces 安装、构建、跨包引用与锁文件。
- [ ] NestJS 装饰器元数据、依赖注入、Express 请求处理与优雅关闭。
- [ ] Prisma + pg adapter 连接、事务、迁移及生成客户端。
- [ ] Better Auth 集成路由、请求体解析、Session Cookie、Redis secondaryStorage、会话撤销及认证 Hooks。
- [ ] nestjs-pino 请求 ID、redact 与 JSON stdout。
- [ ] nestjs-cls 请求上下文传播及异步任务隔离。
- [ ] Throttler Redis 存储、并发限流及代理 IP。
- [ ] class-validator 全局 ValidationPipe。
- [ ] React 19 + Vite + Mantine + Tailwind v4 的构建与 CSS layer 顺序。
- [ ] React Grid Layout 与 React 19 的拖拽、缩放、响应式布局。

若 Bun 运行时存在依赖兼容问题，保留 Bun 包管理与 Monorepo，API 运行时可切换至受支持的 Node.js LTS；此项为预案，不代表目前发现了具体兼容故障。

## 17. 实施路线图

| 阶段 | 优先级 | 交付内容 | 验收基准 |
| --- | --- | --- | --- |
| 01 基础工程 | P0 | Bun Workspaces、TS、Docker、Prisma、Redis、CI | 全新环境可安装、构建和启动 |
| 02 后端基础 | P0 | NestJS、Pino、CLS、Throttler、DTO、OpenAPI | 请求校验、限流、日志及健康检查可用 |
| 03 前端基础 | P0 | Mantine、Tailwind、路由、三段式侧边栏 | 14 个菜单入口、主题切换、响应式布局 |
| 04 认证 | P0 | Better Auth、初始化、登录、Session | 无公开初始化漏洞，会话可撤销 |
| 05 群组权限 | P0 | 用户、群组、权限查询、ACL、会话管理 | 跨群组访问隔离、撤权及最后管理员保护通过测试 |
| 06 审计与设置 | P0 | AuditModule、配置管理 | 重要变更与审计原子提交，日志不泄露秘密 |
| 07 应用与图标 | P0 | 应用 CRUD、分类、收藏、上传及健康检查 | 列表搜索分页、资源权限、状态查询可用 |
| 08 看板与组件 | P0 | 看板 CRUD、组件注册、拖拽布局、资源共享 | 布局保存恢复、并发冲突处理、授权组件可见 |
| 09 集成服务 | P1 | 集成注册、凭据加密、连接测试、Redis 缓存 | 目标访问受控，凭据不暴露 |
| 10 运维完善 | P1 | 邀请、系统日志查询、状态、任务 | 受控日志查询与任务执行可用 |
| 11 扩展能力 | P2 | BullMQ、备份恢复、高级集成、SSE | 按实际需求实现，具备故障恢复测试 |

P0 为首个可用版本所需范围，P1 为下一阶段功能，P2 为按需扩展。侧边栏可提前配置全部入口，但尚未实现的页面必须明确标注状态或暂时隐藏，不提供虚假功能。

### 17.1 MVP 验收清单

- [ ] 初始化管理员、登录及退出。
- [ ] 用户新增或邀请、禁用、群组成员及权限管理。
- [ ] 无角色表，无角色管理页面，无国际化框架。
- [ ] 权限点管理与群组权限授权，API 默认拒绝越权请求。
- [ ] 应用、图标、看板和基础组件的真实数据库 CRUD。
- [ ] 看板拖拽编辑、保存及恢复，应用和看板群组授权。
- [ ] 审计查询、脱敏详情、系统设置与健康检查。
- [ ] Homarr 风格内容布局与 Workspace 三段式导航。
- [ ] 深浅色主题、移动端导航、空数据及错误状态。
- [ ] Docker Compose 安装部署、数据库迁移及核心安全回归通过。

## 18. 架构决策与待验证事项

### 18.1 已确定的设计基准

- Monorepo：Bun Workspaces。
- 后端：NestJS + Express + Prisma + PostgreSQL + Redis + Better Auth。
- 日志及安全：nestjs-pino、nestjs-cls、Throttler、class-validator、自定义 AuditModule。
- 前端：React 19 + Vite + Mantine + Tailwind CSS v4。
- 访问控制：纯群组权限 + 资源 ACL，不引入角色体系。
- 中文界面，不需要国际化。
- UI：Homarr 极简内容风格与选定的 Workspace 三段式菜单。
- 部署：Docker Compose + Nginx，自托管优先。

### 18.2 设计建议与待实施验证

| 项目 | 当前结论 |
| --- | --- |
| 项目名称 | Workspace 暂定，可替换 |
| 主色及布局尺寸 | 根据参考截图提出的设计参数，非精确复刻 |
| 权限管理菜单 | 保留为查询及诊断入口，授权在群组/资源页面完成 |
| 权限缓存 | 版本化 Key + 权威版本校验，具体失效实现待测试 |
| Prisma 模型 | 本文给出表规划和核心示例，完整 Schema 待编写及迁移验证 |
| Better Auth 集成 | 插件选择、Bun 兼容、Redis 故障、会话撤销及 Hooks 需验证 |
| nestjs-audit-log | 首版不引入；未来可按事务及安全需求重新评估 |
| 系统日志查询 | 日志持久化与查询后端待选型，不假定 stdout 可直接检索历史 |
| BullMQ | Redis 已纳入核心基础设施，任务队列按需启用 |
| 备份恢复、SSO、实时通信 | 具体范围及策略后续确认 |
| 依赖版本 | 尚未执行安装或兼容测试，不声明具体版本组合已通过验证 |

### 18.3 官方文档入口（实施参考）

以下为项目实施时可查阅的官方文档入口，本次文档整理未重新核验具体版本或 API 签名。

- [NestJS](https://docs.nestjs.com/)
- [Bun](https://bun.sh/docs)
- [Prisma](https://www.prisma.io/docs)
- [PostgreSQL](https://www.postgresql.org/docs/)
- [Redis](https://redis.io/docs/latest/)
- [Better Auth](https://www.better-auth.com/docs)
- [Mantine](https://mantine.dev/)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [Vite](https://vite.dev/)
- [React](https://react.dev/)
- [TanStack](https://tanstack.com/)
- [Homarr](https://homarr.dev/)

---

本文为前述需求与架构讨论的统一 Markdown 设计基准，不是已经实现并通过测试的项目。后续实施应以用户确认的菜单、群组权限及技术栈为准，所有新增架构决策通过文档更新明确记录。
