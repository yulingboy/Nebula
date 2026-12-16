# Workspace · 自托管应用管理平台

依据 [`docs/architecture.md`](docs/architecture.md) 搭建的可运行 Monorepo：统一应用入口、可拖拽看板、群组权限与资源 ACL、会话与审计、系统设置和运维基础能力。

当前版本 `0.1.0` 是**工程基础 + 核心纵向切片**：认证、群组权限、应用/看板 CRUD、布局持久化、审计、设置、健康检查等主流程已接通；未完成项在[实施状态](#实施状态与边界)中明确列出，界面上也不会展示虚假的可操作入口。

## 界面预览

下面的截图来自本机开发环境的真实运行结果（截图中包含测试数据）：

| 仪表盘                                    | 看板编辑器                                       |
| ----------------------------------------- | ------------------------------------------------ |
| ![仪表盘](docs/screenshots/dashboard.png) | ![看板编辑器](docs/screenshots/board-editor.png) |

| 应用管理                               | 系统设置                                   |
| -------------------------------------- | ------------------------------------------ |
| ![应用管理](docs/screenshots/apps.png) | ![系统设置](docs/screenshots/settings.png) |

## 快速开始（本机开发）

前置：Bun ≥ 1.3、PostgreSQL ≥ 16、Redis ≥ 7；或 Docker（用 Compose 启动基础设施）。

```bash
bun install
bun run env:init                 # 生成 .env 与随机密钥、SETUP_TOKEN；已有 .env 时不覆盖
bun run dev:infra                # 可选：docker compose -f compose.dev.yaml up -d
bun run db:generate              # 生成 Prisma Client（首次必需）
bun run db:deploy                # 应用已有迁移（开发时创建新迁移用 bun run db:migrate）
bun run db:seed                  # 准备系统群组/权限，并在 users 为空时创建初始管理员
bun run dev                      # API :3000 + Web :5173
```

- 浏览器打开 <http://localhost:5173>，使用**账号 `admin`、密码 `123456`** 登录。账号会映射为 `admin@workspace.local`，也可以直接输入完整邮箱。
- 首次 `db:seed` 在数据库没有任何用户时会创建初始管理员（默认 `admin / 123456`），并写入 `setup.initialized` 标记；因此无需走 `/setup`。已有用户时再次 seed 不会重置密码。
- 默认密码仅供首次登录使用，请登录后在右上角用户菜单「修改密码」中改为强密码；也可以通过 `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` / `INITIAL_ADMIN_NAME` 在 seed 前自定义。若数据库已有用户，修改这些变量不会重置已有账号。
- `.env` 的 `APP_URL`、`BETTER_AUTH_URL` 默认是 `http://localhost:5173`，开发时 Vite 会把 `/api` 同源代理到 `:3000`。
- 公开注册在 API 入口显式返回 `403 SIGN_UP_DISABLED`；邀请功能已整体移除，当前不提供邀请接口或邀请页面。
- 受保护的一次性 `/setup` 端点仍保留给没有初始管理员的特殊部署；只要存在用户或初始化标记，该入口就不可用。正常使用上述初始管理员账号时无需关心 `SETUP_TOKEN`。

### 已有 PostgreSQL / Redis 时

不启动 `compose.dev.yaml`，直接把 `.env` 中的 `DATABASE_URL` / `REDIS_URL` 改成可用实例即可。`.env.example` 中的 `workspace:workspace@localhost:5432/workspace` 对应 `compose.dev.yaml` 创建的本地库。

### 常用命令

| 命令                                                  | 用途                                                      |
| ----------------------------------------------------- | --------------------------------------------------------- |
| `bun run dev`                                         | 并行启动 NestJS API 与 Vite Web                           |
| `bun run dev:api` / `bun run dev:web`                 | 单独启动端                                                |
| `bun run env:init`                                    | 从模板生成本机 `.env` 与随机密钥（不覆盖已有 `.env`）     |
| `bun run db:generate`                                 | Prisma Client 生成                                        |
| `bun run db:migrate` / `bun run db:deploy`            | 创建迁移 / 应用既有迁移                                   |
| `bun run db:seed` / `bun run db:studio`               | 系统群组与权限种子 / Prisma Studio                        |
| `bun run typecheck` / `bun run lint` / `bun run test` | 类型检查 / ESLint / Bun 单元测试                          |
| `bun run build`                                       | 生成 Prisma Client，构建 API 与 Web                       |
| `bun run check`                                       | typecheck → lint → test → build 的完整校验                |
| `bun run --filter @workspace/contracts generate`      | 从运行中的 API 生成 `packages/contracts/src/openapi.d.ts` |

Swagger 在开发环境位于 <http://localhost:3000/api/docs>；生产环境默认不暴露（仅 `SWAGGER_ENABLED=true` 时开启）。

## Docker Compose 部署

```bash
cp .env.production.example .env.production
# 编辑 .env.production：APP_URL / BETTER_AUTH_URL / 密码 / 密钥 / SETUP_TOKEN 全部换成真实值
docker compose --env-file .env.production up -d --build
```

- 入口是 Nginx 的 `WORKSPACE_PORT`（默认 `8080`），提供 SPA 与 `/api/*` 同源反向代理；API、PostgreSQL、Redis 不对宿主暴露。
- `migrate` 是一次性服务：执行 `prisma migrate deploy` 与幂等 seed，成功后 API 才启动。
- Compose 首次启动同样会自动创建 `admin / 123456`（可用 `INITIAL_ADMIN_*` 覆盖）；部署到共享环境后务必先登录并修改密码。
- `api` 以非 root 的 `bun` 用户运行；`web` 使用非特权 Nginx 镜像；媒体文件落 `media-data` 命名卷。
- Web 与 API 在 `frontend` 网络，API/数据库/Redis 在内部 `backend` 网络。
- API 健康检查：`GET /api/v1/health/live`（存活）与 `/api/v1/health/ready`（检查 PostgreSQL 与 Redis）。
- 绑定域名或 HTTPS 时，把 `APP_URL`、`BETTER_AUTH_URL` 改成外部地址，并让可信上游终止 TLS。

安全提示：`.env.production.example` 是模板，复制后**必须**替换所有示例值。建议用 `openssl rand -hex 24` 生成 Postgres/Redis 密码（不要含 URL 保留字符），`openssl rand -base64 48` 生成 `BETTER_AUTH_SECRET`，`openssl rand -base64 32` 生成 `INTEGRATION_ENCRYPTION_KEY` 与 `SETUP_TOKEN`。

## 项目结构

```text
.
├── apps/
│   ├── server/                 # NestJS 11 + Express + Prisma + Better Auth
│   │   ├── src/core/           # config / database / redis / auth / context / authorization
│   │   ├── src/common/         # Decorators、Guard、Filter、DTO
│   │   ├── src/modules/
│   │   │   ├── access/         # users、groups、permissions、sessions、setup
│   │   │   ├── workspace/      # apps、boards、dashboard、icons
│   │   │   └── operations/     # audit、settings、health、jobs
│   │   └── test/
│   └── web/                    # React 19 + Vite 7 + React Router 7 + Mantine 9 + Tailwind v4
│       └── src/
│           ├── app/            # React 根、主题与全局 Provider
│           ├── components/     # common / layout / widgets 可复用组件
│           ├── pages/          # <域>/<页面>/index.tsx，按业务域组织页面实现
│           ├── routes/         # config.tsx 为路由+菜单唯一配置，index.tsx 生成 Router
│           └── hooks/ lib/ styles/
├── packages/
│   ├── database/               # 多文件 Prisma Schema、迁移、seed、生成 Client
│   ├── auth/                   # Better Auth 配置与 Prisma/Session/Redis 集成
│   ├── redis/                  # ioredis 客户端与 key 前缀
│   ├── permissions/            # 唯一权限目录、内置群组、默认权限
│   ├── widgets/                # 5 个代码注册组件与 Zod 配置 Schema
│   ├── contracts/              # 共享 DTO + OpenAPI 生成脚本 / openapi.d.ts
│   └── config/                 # 预留（公共 TS 配置目前直接放根目录）
├── docker/                     # api.Dockerfile、web.Dockerfile、nginx.conf
├── scripts/                    # init-dev-env 等
├── docs/architecture.md        # 原始架构设计基准（v1.0）
├── compose.yaml                # 生产拓扑（web → api → postgres / redis）
├── compose.dev.yaml            # 本机开发基础设施（postgres + redis）
└── package.json                # Bun Workspaces 根脚本
```

> 说明：架构文档中列出的 `packages/config` 暂未单独建立，公共 TypeScript/ESLint/Prettier 配置目前位于根目录，后续拆分即可。

## AI 编码助手

AI 助手配置见 [AGENTS.md](AGENTS.md)。项目使用 Mantine 9.9.1，已接入官方
[LLM 文档](https://mantine.dev/llms.txt) 与 `@mantine/mcp-server`；MCP 配置位于
`.mcp.json`、`.cursor/mcp.json` 和 `.vscode/mcp.json`。项目级 Mantine skills 位于
`.agents/skills/`，由 `skills-lock.json` 锁定版本。

UI 现状审阅与重构建议见 [docs/ui-review.md](docs/ui-review.md)。

## 已实现的核心能力

### 1. 认证与会话

- Better Auth + Prisma PostgreSQL：邮箱密码登录、Session Cookie、退出、服务端会话校验。
- Session 保留在数据库；`secondaryStorage` 使用 Redis（带项目/环境前缀，支持 `getAndDelete` 与原子 `increment`），禁用 Cookie 缓存以支持撤销与封禁。
- Better Auth 自带 Redis 限流（登录 5 次/分钟、注册 3 次/分钟、找回密码 3 次/分钟）；业务 API 使用 `@nestjs/throttler` + Redis 存储（默认 120 次/分钟）。
- `db:seed` 在 `users` 为空时直接创建初始管理员（默认账号 `admin`，邮箱 `admin@workspace.local`，密码 `123456`）并加入 Administrators；同时保留 `POST /api/v1/setup/initialize` 作为受 `SETUP_TOKEN` 与 advisory lock 保护的回退路径。两种方式都会以 `setup.initialized` 关闭初始化入口。
- 邀请功能已整体移除：无邀请数据表、接口、权限标识或页面；初始管理员由 `db:seed` 在无用户时创建。

### 2. 群组权限与资源 ACL

- 共享权限目录（`packages/permissions`）共 32 项、10 个分组；不创建 Role/RolePermission 表或页面。
- 内置 `Administrators`（全部权限）、`Members`（8 项基础权限）、`Guests`（虚拟群组，不可分配成员）。
- `@RequirePermissions()` + 全局 `AuthGuard` / `PermissionsGuard` / `OriginGuard`；默认拒绝、未知权限拒绝；所有状态变更请求校验 `Origin`。
- 有效权限 = 所有群组权限并集，带 `permissionVersion` 的版本化 Redis 缓存；授权/成员变更在 PostgreSQL 事务内递增版本，旧缓存立即失效；缓存读取失败时回源数据库。
- 应用与看板分别有群组 ACL（VIEW/EDIT/MANAGE）；列表查询在数据库层按“所有者 / 全局 manage-all / 群组 ACL”过滤，详情与修改再做资源级检查。
- 最后一名有效管理员受 PG advisory lock 保护；禁用用户会撤销其全部 Session，且 Better Auth 的 `session.create.before` 会拒绝被禁用账号建立新会话。
- 群组权限/成员/资源授权变更校验不能授予高于操作者自身的权限，写入审计。

### 3. 应用、分类、图标

- 应用：服务端分页、搜索、分类过滤、仅收藏过滤；CRUD；所有者/群组 ACL 权限判定；收藏；群组授权编辑；被组件引用时拒绝删除。
- 分类：列表、创建/修改/删除（有应用引用时拒绝删除）。
- 图标：本地磁盘 + `media_assets` 元数据，真实文件魔数校验（PNG/JPEG/WebP/GIF）、2 MB 上限、拒绝 SVG、随机存储名、通过受认证与权限保护的 `/api/v1/icons/:id/content` 读取；不直接暴露媒体目录。

### 4. 看板与组件

- 看板：搜索、分页、创建/编辑/删除、公开只读可见性、群组 ACL、所有者与全局管理权限。
- 四种屏幕断点（lg/md/sm/xs）；React Grid Layout v2 拖拽/缩放，按断点保存布局。
- 布局使用 `revision` 乐观并发控制；冲突返回 `409 BOARD_REVISION_CONFLICT` 与最新 revision，不静默覆盖。
- 服务端校验布局组件归属、重复项、最小尺寸、列边界与断点；组件删除自动清理布局项。
- 组件注册表（代码）：应用入口、时钟、日期、文本、Markdown；配置由共享 Zod Schema 校验并版本化。Markdown 用 `react-markdown` 且 `skipHtml`，不执行原始 HTML。
- 看板编辑页支持添加组件、配置、拖拽、保存、共享、编辑信息与只读访问。

### 5. 审计、设置、运维

- 自定义 `AuditModule`：登录/退出、初始化、用户、群组、授权、应用/看板、设置、任务等事件；成功审计与业务写入同一 PostgreSQL 事务；失败记录独立写入。
- 审计快照经敏感键递归脱敏、日期规范化为 ISO；列表/详情/CSV 导出；导出本身也审计；不提供修改或删除审计日志的 API。
- 系统设置：白名单 Schema、默认值、类型校验、拒绝未知 key；当前真正持久化并生效 4 项：站点名称、站点描述、默认主题、主色。主题颜色实时重新生成 Mantine 色阶。
- 健康检查：公开 liveness/readiness；受 `system:read` 保护的详细运行时、延迟、内存信息。
- 系统日志：Pino JSON stdout 的进程内环形缓冲（最近 300 条），界面明确提示非持久化；不会记录请求体、Cookie、Authorization。
- 任务：`cleanup-expired-sessions` 可手动触发的维护任务，执行历史 + 结果摘要 + 审计。

### 6. 前端

- React Router 7 配置式路由：`routes/config.tsx` 中每条记录同时声明 `path`、页面、菜单标签、图标、权限和菜单分组；路由表、侧栏菜单与菜单搜索都从这一份配置派生，不再单独维护菜单路径。页面代码按业务域集中到 `pages/<domain>/<page>/`（例如 `pages/workspace/dashboard/index.tsx`、`pages/access/users/index.tsx`），每个页面目录入口为 `index.tsx`；14 个菜单入口按权限过滤。
- 后端 `modules/` 按 `access`（身份与授权）、`workspace`（应用/看板等）、`operations`（审计/设置/运维）三个领域聚合，每个领域有聚合 module；较大的 service 按职责拆分，单文件保持在约 300 行以内（样例数据/类型定义等声明除外）。
- 固定视口布局：桌面端页面本身不滚动，只有表格/数据区域内部滚动；表格表头在滚动容器内吸顶。≤768px 窄屏回退为主内容区滚动，避免内容被裁切。
- 三段式 Workspace 侧边栏，可折叠 240px/64px，移动端 Drawer。
- 顶部：菜单搜索（Popover 结果）、主题切换（浅色/深色/跟随系统）、用户菜单与退出。
- Mantine 9.9.1 + Tailwind CSS v4（无 Preflight；按 layer 排列 theme/base/mantine/utilities）。
- 页面：仪表盘、应用、看板编辑器、组件、服务集成（P1 状态页）、图标、用户、群组、权限（权限总览 / 矩阵 / 有效权限 / 资源授权）、会话、审计、系统日志、系统状态、任务、系统设置、登录/初始化。
- 加载、错误、空数据、无权限提示；删除与敏感操作确认；Toast 反馈；请求错误带请求 ID。
- 图标管理页按权限显示上传/删除；业务按钮按权限隐藏，但真正的授权始终在服务端执行。

## API 概要

- 认证：`/api/auth/*`（Better Auth；`sign-up` 路由被阻止）
- 业务：`/api/v1/*`
- 公开：`GET /api/v1/setup/status`、`POST /api/v1/setup/initialize`、`GET /api/v1/health/live|ready`
- 其余接口均需 Session，并通过权限与（适用的）资源 ACL 判定
- 统一错误体：`{ statusCode, code, message, requestId, details? }`
- OpenAPI 文档：`/api/docs`；生成类型输出：`packages/contracts/src/openapi.d.ts`

主要端点：

| 领域     | 端点                                                                                                                                |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| 当前用户 | `GET /users/me`、`GET /users/me/permissions`、`GET /users/:id/permissions`                                                          |
| 应用     | `GET/POST /apps`、`GET/PATCH/DELETE /apps/:id`、`PUT /apps/:id/access`、`POST/DELETE /apps/:id/favorite`                            |
| 分类     | `GET/POST /categories`、`PATCH/DELETE /categories/:id`                                                                              |
| 图标     | `GET/POST /icons`、`GET /icons/:id/content`、`DELETE /icons/:id`                                                                    |
| 看板     | `GET/POST /boards`、`GET/PATCH/DELETE /boards/:id`、`PUT /boards/:id/layout`、`PUT /boards/:id/access`                              |
| 组件     | `GET /widgets/definitions`、`POST /boards/:id/widgets`、`PATCH/DELETE /widgets/:id`                                                 |
| 用户     | `GET/PATCH/DELETE /users`（含 `/users/:id`）                                                                                        |
| 群组     | `GET/POST /groups`、`GET/PATCH/DELETE /groups/:id`、`PUT /groups/:id/members`、`PUT /groups/:id/permissions`、`GET /groups/options` |
| 会话     | `GET /sessions`、`DELETE /sessions/:id`                                                                                             |
| 审计     | `GET /audit-logs`、`GET /audit-logs/:id`、`GET /audit-logs/export`                                                                  |
| 系统     | `GET /system/health`、`GET /system-logs`、`GET /jobs`、`POST /jobs/:id/run`、`GET/PATCH /settings`                                  |
| 权限     | `GET /permissions`                                                                                                                  |

## 数据层

- Prisma 7 多文件 Schema：认证、用户、群组、看板、组件、应用、分类、集成、媒体、审计、设置、任务；已生成并应用 2 个迁移。
- 核心表与文档一致；`Integration*` 等 P1 表已建好但尚无业务接口。
- `GroupPermission` 只存权限字符串；`AuditLog` 无外键保存操作人/资源名称快照；资源 ACL 使用各自的关联表。
- seed 幂等：创建/修正 3 个系统群组，补齐 Administrators 的 32 项权限与 Members 的 8 项默认权限；不会覆盖管理员已调整的 Members 权限；仅在 `users` 为空时创建初始管理员 `admin / 123456`。

## 环境变量

见 [`.env.example`](.env.example) 与 [`.env.production.example`](.env.production.example)。关键项：

| 变量                                                                    | 说明                                                                                                  |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `APP_URL` / `BETTER_AUTH_URL`                                           | 浏览器访问 Workspace 的公开地址（生产通常是同一地址）                                                 |
| `DATABASE_URL` / `REDIS_URL`                                            | 开发用连接串；Compose 生产配置由 compose 从组件生成                                                   |
| `BETTER_AUTH_SECRET`                                                    | ≥ 32 字符；生产必须随机                                                                               |
| `INTEGRATION_ENCRYPTION_KEY`                                            | base64 编码的 32 字节主密钥（为 P1 集成预留，当前只校验不调用）                                       |
| `SETUP_TOKEN`                                                           | 首次初始化的一次性令牌；成功后建议移除                                                                |
| `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` / `INITIAL_ADMIN_NAME` | 仅在 `users` 为空时由 seed 用于创建初始管理员；默认 `admin@workspace.local` / `123456` / `系统管理员` |
| `TRUSTED_ORIGINS`                                                       | 额外可信来源，逗号分隔（非浏览器客户端不在此列）                                                      |
| `TRUST_PROXY`                                                           | 本机开发留空；经一层 Nginx 时设 `1`，让限流与审计 IP 使用真实客户端                                   |
| `MEDIA_STORAGE_PATH`                                                    | 本地媒体根目录；容器默认 `/data/media`                                                                |
| `SWAGGER_ENABLED`                                                       | 生产默认 false；仅开发/验收时启用                                                                     |

## 安全要点

- Helmet、收紧的 CORS、`x-powered-by` 关闭、全局 DTO 白名单与 `forbidNonWhitelisted`。
- 状态变更请求的 Origin 校验在 Nest Guard 中对全部 `/api/v1` 路由生效；Better Auth 路由使用其自身 originCheck。
- `pino` 对 Cookie、Authorization、`x-setup-token`、Set-Cookie 设置 redact；审计脱敏是独立的第二层。
- 上传文件不信任 MIME 头，按魔数识别，不使用原始文件名作为路径，拒绝 SVG。
- 应用 URL 只允许 http/https。应用健康检查的服务端出站访问**尚未实现**，因此目前没有可发起 SSRF 的抓取入口。
- 生产错误不返回堆栈/连接串；统一错误体带 `requestId`。
- 权限缓存版本、事务内审计、最后管理员保护、看板 revision。

## 实施状态与边界

### 已完成

- 工程：Bun Workspaces、TS、ESLint/Prettier、Docker 多阶段镜像、Compose（含基础设施开发文件）、Nginx、环境校验与随机密钥初始化脚本。
- 后端基础设施：NestJS、Prisma 7 + `@prisma/adapter-pg`、PostgreSQL 迁移、Redis、Pino、CLS、Throttler+Redis、class-validator、Swagger、统一错误过滤器。
- 认证与访问控制：初始化、登录/退出、用户、群组、权限、会话、资源 ACL、权限缓存失效、审计。
- 业务：应用/分类/图标/看板/组件配置与布局；设置；健康检查；系统日志缓冲；两项维护任务。
- 前端：14 个路由、响应式三段式导航、主题、完整列表与编辑界面、看板拖拽编辑器。
- 验证：类型检查、ESLint、10 个单元测试、API/Web 构建、真实浏览器登录与逐页导航、看板拖拽/保存/添加组件、RBAC/ACL 与固定视口滚动检查。

### 尚未实现 / 后续阶段

| 项目                                         | 当前状态                                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 服务集成 Portainer/Jellyfin 等               | 页面为 P1 规划页；数据表预留，无外部调用、凭据加密写入、连接测试接口                                         |
| 应用健康检查 / `service-status` 组件         | 未实现；`App.healthCheckConfig` 已预留但无抓取任务与允许列表策略                                             |
| 图标与应用的绑定                             | 图标可独立上传/管理；应用的 `iconId` 选择器与上传图标预览尚未接入，应用列表用名称缩写                        |
| 邮箱发送                                     | 当前不发送邮件；邀请功能已移除                                                                               |
| 密码重置、OAuth、2FA、Better Auth Admin 插件 | 未启用                                                                                                       |
| 更多系统设置分类                             | 认证/安全/看板/邮件/存储/日志/备份仅以说明呈现；当前只有 4 个真实持久化设置                                  |
| Guests 匿名公开访问                          | 未启用；`PUBLIC` 看板目前仅对已登录且拥有 `board:list` 的用户只读                                            |
| 系统日志持久化/查询后端                      | 仅进程内最近 300 条，重启清空                                                                                |
| BullMQ、备份恢复、SSE、高级任务调度          | 未实现                                                                                                       |
| 更完整自动化                                 | 现有 Bun 单元测试与手工/Playwright 冒烟；尚无持久化的 CI Playwright E2E 套件与 PostgreSQL/Redis 集成测试夹具 |

更多设计依据见 [`docs/architecture.md`](docs/architecture.md)。

## 许可

私有项目草稿；未声明开源许可证。
