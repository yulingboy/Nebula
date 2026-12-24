# Workspace · 自托管应用管理平台

依据 [`docs/architecture.md`](docs/architecture.md) 搭建的可运行 Monorepo：统一应用入口、群组权限与资源 ACL、会话与审计、系统设置和运维基础能力。

当前版本 `0.1.0` 是**工程基础 + 核心纵向切片**：认证、群组权限、应用 CRUD、审计、设置、健康检查等主流程已接通；未完成项在[实施状态](#实施状态与边界)中明确列出，界面上也不会展示虚假的可操作入口。

## 快速开始（本机开发）

前置：Bun ≥ 1.3、PostgreSQL ≥ 16、Redis ≥ 7；或 Docker（用 Compose 启动基础设施）。

```bash
bun install
bun run env:init                 # 生成 .env 与随机密钥、SETUP_TOKEN；已有 .env 时不覆盖
bun run dev:infra                # 可选：docker compose -f compose.dev.yaml up -d
bun run db:generate              # 生成 Prisma Client（首次必需）
bun run db:deploy                # 应用已有迁移（开发时创建新迁移用 bun run db:migrate）
bun run db:seed                  # 准备系统群组/权限，并在 users 为空时创建初始管理员
bun run dev                      # API :3000 + Web :5173 + Demo :4179
```

- 浏览器打开 <http://localhost:5173>，使用**账号 `admin`、密码 `123456`** 登录。账号会映射为 `admin@workspace.local`，也可以直接输入完整邮箱。
- 演示子应用位于 <http://localhost:4179>，使用 Vue 3 + Vite，独立于主站并可直接作为 iframe 应用嵌入；详见 `apps/demo-app/README.md`。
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
| `bun run dev:demo`                                    | 单独启动 Vue 演示子应用（:4179）                          |
| `bun run env:init`                                    | 从模板生成本机 `.env` 与随机密钥（不覆盖已有 `.env`）     |
| `bun run db:generate`                                 | Prisma Client 生成                                        |
| `bun run db:migrate` / `bun run db:deploy`            | 创建迁移 / 应用既有迁移                                   |
| `bun run db:seed` / `bun run db:studio`               | 系统群组与权限种子 / Prisma Studio                        |
| `bun run typecheck` / `bun run lint` / `bun run test` | 类型检查 / ESLint / Bun 单元测试                          |
| `bun run build`                                       | 生成 Prisma Client，构建 API、Web 与 Vue 演示子应用       |
| `bun run check`                                       | typecheck → lint → test → build 的完整校验                |
| `bun run --filter @workspace/contracts generate`      | 从运行中的 API 生成 `packages/contracts/src/openapi.d.ts` |

Swagger 在开发环境位于 <http://localhost:3000/api/docs>；生产环境默认不暴露（仅 `SWAGGER_ENABLED=true` 时开启）。

### Web 加载与构建检查

群组列表 `GET /api/v1/groups` 仅返回摘要和数量。成员、权限和版本从 `GET /api/v1/groups/:id` 读取。用户选择器使用 `GET /api/v1/users/options` 分页搜索，图标选择器按需请求图标列表。首页和快捷搜索共享 `GET /api/v1/apps/catalog` 返回的完整可见目录，30 秒内复用缓存，应用变更后主动失效。升级时请同步部署 API 与 Web。

Web 构建固定使用生产模式。运行 `bun run build` 后执行 `bun scripts/check-web-bundle.ts`，按 Vite 清单递归统计入口和静态依赖的 Gzip 大小，排除按需加载的路由及弹窗。基准提交 `1d2ecea` 在生产模式下约为 297 KB，拆包后约为 206 KB。CI 上限为 250,000 字节。

### 前端列表回归测试

运行 `bun run dev:web`，在另一个终端执行 `bun run test:web-lists`。测试使用本机 Chrome 和模拟 API，覆盖搜索防抖、取消旧请求、分页回退、表格滚动、表单校验与审计导出。默认访问 `http://localhost:5173`，可用 `WEB_TEST_URL` 指定本地服务地址。设置 `SNAP_DIR` 可保存用户管理页的桌面和移动端深浅色截图。

### 集成测试与接口契约

CI 在临时 PostgreSQL 和 Redis 上运行集成测试。要在本地复现，请先为一次性测试库应用迁移和种子数据，再将 `INTEGRATION_DATABASE_URL` 和 `INTEGRATION_REDIS_URL` 指向这两个独立服务并运行 `bun run check`。缺少任一变量时跳过集成测试。测试会实际执行清理任务，请勿连接业务数据库。

CI 还会启动测试 API 并重新生成 OpenAPI 类型。接口变更时请同步提交生成结果。

### 维护任务中断恢复

升级前执行 `bun run db:deploy` 添加任务执行次数字段。API 启动时和每 5 分钟检查一次运行超过 15 分钟的任务。仅当自动清理仍开启时，系统才会重新认领北京时间当天的定时任务，含首次执行共尝试最多 3 次。手动任务、跨日任务和达到上限的中断任务标记为失败，可核对执行记录后手动重试。正常返回错误的任务不自动重试。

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

## 项目结构

```text
.
├── apps/
│   ├── demo-app/               # Vue 3 + Vite 演示子应用（:4179，无 React 依赖）
│   ├── server/                 # NestJS 11 + Express + Prisma + Better Auth
│   │   ├── src/core/           # config / database / redis / auth / context / authorization
│   │   ├── src/common/         # Decorators、Guard、Filter、DTO
│   │   ├── src/modules/
│   │   │   ├── access/         # users、groups、permissions、sessions、setup
│   │   │   ├── workspace/      # apps、dashboard、icons、home-widgets、search-engines
│   │   │   └── operations/     # audit、settings、health、jobs
│   │   └── src/**/*.test.ts   # 与实现放在一起的 Bun 测试
│   └── web/                    # React 19 + Vite 7 + React Router 7 + Mantine 9 + Tailwind v4
│       └── src/
│           ├── app/            # React 根、主题、Provider、客户端配置
│           ├── api/            # 按领域封装的 API 请求函数
│           ├── components/     # common 可复用组件
│           ├── layouts/        # AdminShell、AuthLayout 等布局
│           ├── pages/          # <域>/<页面>/index.tsx，按业务域组织页面实现
│           ├── routes/         # config.tsx 为路由+菜单唯一配置，index.tsx 生成 Router
│           ├── types/          # 前端数据类型
│           ├── utils/          # 格式化等工具函数
│           └── hooks/ styles/
├── packages/
│   ├── app-sdk/                # iframe 通信 SDK：消息校验、桥接运行时、Vue Router 适配器
│   ├── database/               # 多文件 Prisma Schema、迁移、seed、生成 Client
│   ├── auth/                   # Better Auth 配置与 Prisma/Session/Redis 集成
│   ├── redis/                  # ioredis 客户端与 key 前缀
│   ├── permissions/            # 唯一权限目录、内置群组、默认权限
│   ├── contracts/              # 共享 DTO + OpenAPI 生成脚本 / openapi.d.ts
│   └── api-client/             # 共享 API 客户端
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
现有功能完整性与优先级审阅见 [docs/feature-review.md](docs/feature-review.md)。

## 已实现的核心能力

### 1. 认证与会话

- Better Auth + Prisma PostgreSQL：邮箱密码登录、Session Cookie、退出、服务端会话校验。
- Session 保留在数据库；`secondaryStorage` 使用 Redis（带项目/环境前缀，支持 `getAndDelete` 与原子 `increment`），禁用 Cookie 缓存以支持撤销与封禁。
- Better Auth 自带 Redis 限流（登录 5 次/分钟、注册 3 次/分钟、找回密码 3 次/分钟）；业务 API 使用 `@nestjs/throttler` + Redis 存储（默认 120 次/分钟）。
- `db:seed` 在 `users` 为空时直接创建初始管理员（默认账号 `admin`，邮箱 `admin@workspace.local`，密码 `123456`）并加入 Administrators；同时保留 `POST /api/v1/setup/initialize` 作为受 `SETUP_TOKEN` 与 advisory lock 保护的回退路径。两种方式都会以 `setup.initialized` 关闭初始化入口。
- 邀请功能已整体移除：无邀请数据表、接口、权限标识或页面；初始管理员由 `db:seed` 在无用户时创建。

### 2. 群组权限与资源 ACL

- 系统权限目录（`packages/permissions`）共 24 项、7 个分组；不创建 Role/RolePermission 表或页面。应用功能权限点存于 `app_permission_points`，按「应用 → 模块 → 权限点」在权限管理页维护，标识格式为 `<app-slug>:<module>:<permission>`。框架本身是内置应用，不可删除，但同样可以维护自定义权限点（标识前缀 `framework:`）。
- 内置 `Administrators`（全部权限）、`Members`（4 项基础权限）、`Guests`（虚拟群组，不可分配成员）。
- `@RequirePermissions()` + 全局 `AuthGuard` / `PermissionsGuard` / `OriginGuard`；默认拒绝、未知权限拒绝；所有状态变更请求校验 `Origin`。
- 有效权限 = 所有群组权限并集，带 `permissionVersion` 的版本化 Redis 缓存；授权/成员变更在 PostgreSQL 事务内递增版本，旧缓存立即失效；缓存读取失败时回源数据库。
- 应用有群组 ACL（VIEW/EDIT/MANAGE）；列表查询在数据库层按“所有者 / 全局 manage-all / 群组 ACL”过滤，详情与修改再做资源级检查。
- 最后一名有效管理员受 PG advisory lock 保护；禁用用户会撤销其全部 Session，且 Better Auth 的 `session.create.before` 会拒绝被禁用账号建立新会话。
- 群组权限/成员/资源授权变更校验不能授予高于操作者自身的权限，写入审计。

### 3. 应用、分类、图标

应用列表每页只读取一次有效权限和一次群组成员关系，列表与详情共用访问级别计算逻辑。详见[应用列表性能与回归验证](docs/app-list-verification.md)。

- 应用：服务端分页、搜索、分类过滤、仅收藏过滤；CRUD；所有者/群组 ACL 权限判定；收藏；群组授权编辑。
- 分类：列表、创建/修改/删除（有应用引用时拒绝删除）。
- 图标：本地磁盘 + `media_assets` 元数据，真实文件魔数校验（PNG/JPEG/WebP/GIF）、2 MB 上限、拒绝 SVG、随机存储名、通过受认证与权限保护的 `/api/v1/icons/:id/content` 读取；不直接暴露媒体目录。

### 4. 审计、设置、运维

- 自定义 `AuditModule`：登录/退出、初始化、用户、群组、授权、应用、设置、任务等事件；成功审计与业务写入同一 PostgreSQL 事务；失败记录独立写入。
- 审计快照经敏感键递归脱敏、日期规范化为 ISO；列表/详情/CSV 导出；导出本身也审计；不提供逐条修改或删除审计记录的接口，超期记录由维护任务统一清理。
- 系统设置按注册项校验并持久化。管理员可以配置站点信息、登录提示、主题、初始密码长度、应用检查超时、日志保留和维护计划。
- 健康检查：公开 liveness/readiness；受 `system:read` 保护的详细运行时、延迟、内存信息。
- 系统日志保存在当前 API 进程内，默认 1000 条，可设为 100–5000 条。调低容量会立即丢弃最旧记录，调高无法恢复已丢弃的记录。查询默认返回 100 条，最多 300 条。将上一页最后一条日志的 ID 作为 `before` 即可获取更早的记录。重启后日志清空。
- 任务管理支持手动清理过期会话、过期验证令牌和超期审计日志。手动运行需要 `job:manage`，每次执行写入任务历史与审计记录。审计日志默认保留 90 天，可设为 7–3650 天，清理会永久删除早于截止时间的记录。
- 定时清理默认关闭，旧版预设不会触发删除。具备 `settings:update` 和 `job:manage` 的管理员可以调整保留期，在系统设置的「运维与日志」中启用定时维护。启用后每天北京时间 03:00 执行上述三项任务。共享同一数据库的 API 实例按日期和任务去重。停机期间不补跑，失败后可手动重试。
- 在应用编辑框中可选择或清除图标，需具备 `icon:read`。删除图标后解除绑定。工作区按应用 ID 恢复标签，名称、图标和英文标识变更会同步，入口地址变化时重置旧子路径并重新加载。

### 5. 前端

首页右上角的放大镜打开搜索弹窗，只搜索当前用户可访问的应用，不调用外部搜索引擎。

- React Router 7 配置式路由：`routes/config.tsx` 中每条记录同时声明 `path`、页面、菜单标签、图标、权限和菜单分组；路由表与侧栏菜单都从这一份配置派生，不再单独维护菜单路径。页面代码按业务域集中到 `pages/<domain>/<page>/`（例如 `pages/workspace/dashboard/index.tsx`、`pages/access/users/index.tsx`），每个页面目录入口为 `index.tsx`；13 个菜单入口按权限过滤。
- 后端 `modules/` 按 `access`（身份与授权）、`workspace`（应用等）、`operations`（审计/设置/运维）三个领域聚合，每个领域有聚合 module；较大的 service 按职责拆分，单文件保持在约 300 行以内（样例数据/类型定义等声明除外）。
- 固定视口布局：桌面端页面本身不滚动，只有表格/数据区域内部滚动；表格表头在滚动容器内吸顶。≤768px 窄屏回退为主内容区滚动，避免内容被裁切。
- 三段式 Workspace 侧边栏，可折叠 240px/64px，移动端 Drawer。
- 顶部：主题切换（浅色/深色/跟随系统）、用户菜单与退出。
- Mantine 9.9.1 + Tailwind CSS v4（无 Preflight；按 layer 排列 theme/base/mantine/utilities）。
- 页面：仪表盘、应用、图标、小组件、用户、群组、权限（权限点管理）、会话、审计、系统日志、系统状态、任务、系统设置、登录/初始化。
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
| 应用     | `GET/POST /apps`、`GET/PATCH/DELETE /apps/:id`、`PUT /apps/:id/access`、`PUT /apps/:id/owner`、`POST /apps/:id/health-check`、`POST/DELETE /apps/:id/favorite`                            |
| 分类     | `GET/POST /categories`、`PATCH/DELETE /categories/:id`                                                                              |
| 图标     | `GET/POST /icons`、`GET /icons/:id/content`、`DELETE /icons/:id`                                                                    |
| 用户     | `GET/POST /users`、`PATCH /users/me`、`PATCH/DELETE /users/:id`                                                                                        |
| 群组     | `GET/POST /groups`、`GET/PATCH/DELETE /groups/:id`、`PUT /groups/:id/members`、`PUT /groups/:id/permissions`、`GET /groups/options` |
| 会话     | `GET /sessions`、`DELETE /sessions/:id`                                                                                             |
| 审计     | `GET /audit-logs`、`GET /audit-logs/:id`、`GET /audit-logs/export`                                                                  |
| 系统     | `GET /system/health`、`GET /system-logs`、`GET /jobs`、`POST /jobs/:id/run`、`GET/PATCH /settings`                                  |
| 权限     | `GET /permissions`                                                                                                                  |

## 数据层

- Prisma 7 多文件 Schema：认证、用户、群组、应用、分类、媒体、审计、设置、任务；已生成并应用 5 个迁移。
- `GroupPermission` 只存权限字符串；`AuditLog` 无外键保存操作人/资源名称快照；资源 ACL 使用各自的关联表。
- seed 幂等：创建/修正 3 个系统群组，补齐 Administrators 的 24 项权限与 Members 的 4 项默认权限；不会覆盖管理员已调整的 Members 权限；仅在 `users` 为空时创建初始管理员 `admin / 123456`。

## 环境变量

见 [`.env.example`](.env.example) 与 [`.env.production.example`](.env.production.example)。关键项：

| 变量                                                                    | 说明                                                                                                  |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `APP_URL` / `BETTER_AUTH_URL`                                           | 浏览器访问 Workspace 的公开地址（生产通常是同一地址）                                                 |
| `DATABASE_URL` / `REDIS_URL`                                            | 开发用连接串；Compose 生产配置由 compose 从组件生成                                                   |
| `BETTER_AUTH_SECRET`                                                    | ≥ 32 字符；生产必须随机                                                                               |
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
- 应用 URL 只允许 HTTP/HTTPS。调用 `POST /api/v1/apps/:id/health-check` 需要 `app:list` 和该应用的访问权。API 会发起 GET 请求，不自动跟随重定向。目前没有出站目标允许列表，部署时应限制 API 的网络访问范围。
- 生产错误不返回堆栈/连接串；统一错误体带 `requestId`。
- 权限缓存版本、事务内审计、最后管理员保护。

## 实施状态与边界

### 已完成

- 工程：Bun Workspaces、TS、ESLint/Prettier、Docker 多阶段镜像、Compose（含基础设施开发文件）、Nginx、环境校验与随机密钥初始化脚本。
- 后端基础设施：NestJS、Prisma 7 + `@prisma/adapter-pg`、PostgreSQL 迁移、Redis、Pino、CLS、Throttler+Redis、class-validator、Swagger、统一错误过滤器。
- 认证与访问控制：初始化、登录/退出、用户、群组、权限、会话、资源 ACL、权限缓存失效、审计。
- 业务：应用/分类/图标；设置；健康检查；系统日志缓冲；维护任务。
- 前端：13 个菜单入口、响应式三段式导航、主题与完整管理界面。
- 验证：类型检查、ESLint、单元测试、API/Web 构建、真实浏览器登录与逐页导航、RBAC/ACL 与固定视口滚动检查。

### 尚未实现 / 后续阶段

| 项目                                         | 当前状态                                                                                                     |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 应用健康检查 / `service-status` 组件         | 已支持按请求检查应用，尚无定时探测任务与状态组件                                             |
| 邮箱发送                                     | 当前不发送邮件；邀请功能已移除                                                                               |
| 密码重置、OAuth、2FA、Better Auth Admin 插件 | 未启用                                                                                                       |
| 更多系统设置分类 | 邮件、存储和备份恢复尚未接入 |
| 系统日志持久化/查询后端 | 仅进程内缓冲，可配置容量，重启清空 |
| BullMQ、备份恢复、SSE、高级任务调度          | 未实现                                                                                                       |
| 更完整自动化                                 | 现有 Bun 单元测试与手工/Playwright 冒烟；尚无持久化的 CI Playwright E2E 套件与 PostgreSQL/Redis 集成测试夹具 |

更多设计依据见 [`docs/architecture.md`](docs/architecture.md)。

## 许可

私有项目草稿；未声明开源许可证。
