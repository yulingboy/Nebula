# 现有功能审阅

审阅日期：2026-12-16 · 基线：`93d54c7`（已移除看板、组件、服务集成、菜单搜索）

范围：登录 / 初始化 / 改密、用户、群组、权限、会话、应用与分类、图标、Dashboard、审计、系统日志、系统状态、任务、系统设置。

> **修复状态（2026-12-16）**：下文的 P0 三项已修复：管理员可新建/编辑用户、应用描述与分类可清空、可转移应用所有者。此外已补路由权限守卫、CSV 公式注入防护、筛选分页请求修正、分类校验、改密弹窗清理、登录 SPA 导航、站点名称/描述贯通、Dashboard 布局与动作中文化、路由错误边界。原文保留为修复前的审阅记录；仍未处理的项目包括 100 条选择器上限、列表筛选 URL 持久化、更多自动化测试，以及 UI 视觉规范类 checker 提示。

结论：主流程可以通过类型检查和正常路径冒烟，但有几处“功能看起来存在、实际走不通”的缺口，优先修这些，比继续新增页面更重要。

## P0 · 影响主流程可用性

### 1. 移除邀请后，系统没有任何新增用户入口

- `UsersController` 只有 `GET`、`PATCH`、`DELETE`（`apps/server/src/modules/access/users/users.controller.ts:14-47`），没有创建用户接口；`users` 页面也没有新建/编辑资料入口。
- 目前只有 `db:seed` 和一次性 `/setup/initialize` 能创建最初的管理员。邀请功能删除后，管理员无法再添加第二个用户。
- 影响：用户管理、群组权限、资源 ACL 只能对初始管理员生效，多用户协作实际不可用。
- 建议：增加“管理员创建用户”的受控流程（设置初始密码、首次登录改密、写入审计），无需恢复邀请功能；同时补齐编辑姓名等基础资料入口。

### 2. 编辑应用时无法清空描述或分类

- `AppFormModal` 将空描述转为 `undefined`，清空分类也发送 `undefined`（`pages/workspace/apps/AppFormModal.tsx:52-57`）。
- `UpdateAppDto` 没有 `null` 语义，服务端只在字段 `!== undefined` 时更新（`apps.service.ts:146-152`），因此这两个字段永远保留旧值。
- 建议：更新 DTO 使用可空的 `description` / `categoryId`，前端明确发送空字符串 / `null`；补充“清空字段”的测试。

### 3. 提示用户“先转移应用归属”，但没有转移功能

- 用户删除在拥有应用时返回 409，并要求“请先转移归属后再删除”（`users.service.ts:197-203`）。
- 全项目没有应用 owner 转移 API 或 UI；`createdById` 只在创建时写入，没有修改入口。
- 影响：拥有过应用的用户永远无法在界面内删除，错误提示无法执行。
- 建议：增加管理员转移应用所有者功能；或调整删除策略并明确结果，同时记录审计和更新资源 ACL。

## P1 · 安全与一致性问题

### 4. 菜单权限过滤 ≠ 路由权限守卫

`getVisibleMenuSections()` 只隐藏菜单（`routes/config.tsx:162-169`），`routes/index.tsx:10` 直接渲染所有受保护页面。直接访问无权限地址会进入页面，再由接口返回 403，显示为普通加载失败。建议在路由配置中使用同一条权限字段加统一守卫和 403 页面。

### 5. 审计 CSV 存在公式注入风险

`csvCell()` 只做引号转义和换行替换（`audit.controller.ts:11-14`）。如果应用名等用户可控字段以 `= + - @` 开头，导出 CSV 后用 Excel 打开可能被解释为公式。建议对这类开头前加 `'` 或空格，并给导出文件加相应处理与测试。

### 6. 人员/权限选择器只读取前 100 条

群组选成员、有效权限选用户、资源授权选应用都固定 `pageSize: 100`（例如 `pages/access/groups/index.tsx:42-44`、`pages/access/permissions/index.tsx:39-40,54-55`）。超过 100 条后无法选择，已有但不在前 100 条内的成员可能丢失显示。建议改用远程搜索或分页选择器。

### 7. 列表筛选与分页状态不同步

`users`、`sessions`、`apps`、`audit-logs` 用 `useEffect(() => setPage(1), [...])` 重置页码（如 `users/index.tsx:41`）。筛选变化会先用旧页码发一次请求，再重置重发；刷新/返回也会丢失筛选与分页。建议迁移到 `useSearchParams`，并使用 `keepPreviousData`。

### 8. 字段校验存在可绕过/不一致

- `CreateAppDto`、`UpdateAppDto`、`CreateCategoryDto` 等的 `Length(1, 100)` 允许纯空格，服务层再 `.trim()` 后可能写入空名称（`apps.dto.ts` / `apps.service.ts`）。建议对字符串先 trim 再校验，或使用自定义校验。
- `UpdateCategoryDto.color` 只限制长度 7（`apps.dto.ts:116-123`），而 `CreateCategoryDto` 限制固定色板；更新接口可写入任意 7 字符颜色，前端也没有分类编辑 UI。
- `CategoriesService.update` 没有名称查重，重名会落到 Prisma 通用 409，而不是 `CATEGORY_NAME_TAKEN`。
- 建议统一 DTO 规则、补 trim、补分类查重与前端编辑入口。

### 9. 密码弹窗回显上次输入；默认密码提示一直存在

`ChangePasswordModal` 仅在成功后调用 `form.reset()`（`components/layout/ChangePasswordModal.tsx:32`）；取消/关闭后再次打开会保留上次输入的密码。提示文案始终写“默认密码 123456”，修改密码后仍出现。建议关闭时清空状态和错误，并将提示改为不暴露初始凭据的通用话术。

## P2 · 体验与可维护性

### 10. 登录跳转绕开 Router

`pages/auth/login/index.tsx:42,86` 使用 `window.location.assign('/dashboard')`，整页刷新并丢失 SPA 状态；登录后不会回到原目标页。建议使用 `useNavigate` / `router.navigate`，并支持 `redirect` 参数。

### 11. 设置项没有完整接入界面

- `general.siteName` 只更新 `document.title`（`app/providers.tsx:37-38`），侧栏品牌 `Brand`、`AuthLayout`、登录页和通知仍写死“Workspace”。
- `general.siteDescription` 在所有前端代码中都没有被读取（只有定义和 API 返回）；设置页描述称站点名称显示在登录页，目前并未实现。
- 建议增加站点设置 context，统一品牌名、描述、favicon、登录页文案，并在未登录页也能读取公开基础信息。

### 12. 仪表盘与通用 UI 的小问题

- 移除看板后 `InlineStats` 仍使用 `lg:grid-cols-6`（`components/common/ui.tsx:143`），当前最多只有 4 个统计项，会留两个空列。
- 最近动态直接显示 `auth.login`、`settings.update`、`SUCCESS` 等内部值（`RecentActivitySection.tsx:43`），建议映射为中文动作/状态。
- `setup` 和 `not-found` 仍有 `<Link><Button>` 嵌套交互元素；建议统一 `<Button component={Link}>`。
- `createBrowserRouter` 没有 `errorElement`；页面渲染异常会落到路由库默认错误页。
- 官方 `mantine-ui` checker 仍有 153 error / 34 warning（主要是 `dimmed-text`、`light-variant`、inline style），属于统一视觉治理，不必机械批量改。

### 13. 工程与测试

- `bun test` 只有 8 个测试、3 个文件：环境校验、审计脱敏、权限目录。用户创建、ACL、最后管理员、迁移、CSV、路由权限等关键逻辑没有自动化覆盖。
- 浏览器冒烟脚本目前只在 `/tmp`，没有进入仓库；CI 只跑 `bun run check`。
- 建议补：关键 service 单元测试、API 集成测试（真实 PostgreSQL/Redis）、少量路由/权限 E2E；`bun run check` 中保留可重复的冒烟步骤。
- `packages/contracts/src/openapi.d.ts` 已生成但页面请求仍手写泛型，契约可能漂移；可逐步改为 OpenAPI 派生类型或共享 DTO。
- 已顺手清理删除功能后残留的 `.github/workflows/ci.yml` `INTEGRATION_ENCRYPTION_KEY` 环境变量。

## 建议顺序

1. 用户创建链路 + 应用所有者转移（否则账号和权限体系无法真正扩展）
2. 修应用字段清空、分类更新校验、密码弹窗与登录导航
3. 路由权限守卫 + 统一 403/错误页
4. URL 化列表状态、远程搜索选择器、CSV 防护
5. 站点品牌/设置贯通、Dashboard 与通用 UI 清理
6. 补测试与 CI 冒烟

## 验收建议

- 用 1 名管理员 + 1 名普通用户跑通：创建用户 → 加入群组 → 授权应用 → 普通用户登录 → 查看 → 权限拒绝。
- 测试应用描述/分类的“设为空”、分类重名/非法颜色、最后管理员保护、超过 100 个用户时的群组选人。
- 直接访问无权限路由、直接访问旧 `/boards/*` 等路径、打开导出 CSV 公式样本。
