# UI 审阅与重构建议

审阅日期：2026-12-16 · 范围：`apps/web/src` 的页面、布局与共用 UI 组件

> 后续调整：服务集成、看板、组件管理与菜单搜索已按需求整体移除；下文涉及这些功能的
> 页面建议不再适用。权限目录现为 23 项。

本次只做审阅，不包含 UI 行为改动。当前已有固定视口、仅数据区域滚动、
统一 `PageContainer` / `PageHeader` / `EmptyState` / `ErrorState` / `TableRegion`
以及由同一配置驱动的路由与菜单，基础较好；以下按投入回报排序。

依赖已升级到 Mantine 9.9.1（React 19.2.9）。官方 `mantine-ui` skill 的静态检查器
当前报告 **159 error / 36 warning**，集中在 `dimmed-text`（92）、`light-variant`（64）、
`inline-style`（21）、`default-prop`（13）、`badge-case`（3）与 `native-scroll`（2）。
这些是视觉规范类提示，不是运行时缺陷；其中“禁用 light/subtle 变体”属于该 skill 的
强主张，建议作为统一视觉决策评估，不要机械批量修改。`badge-case` 的 3 项来自群组
专有名词保留原大小写的刻意调整。其余问题更能直接改善可用性，见下。

## P0：正确性与高风险体验

### 1. 菜单有权限过滤，直接访问路由没有

`getVisibleMenuSections()` 只过滤菜单（`routes/config.tsx:192`），
`protectedRoutes` 在 `routes/index.tsx:10` 直接渲染页面。无权限用户仍可从地址栏
进入页面并触发 403 接口请求。

建议：把权限声明提升为路由条目的字段，菜单和路由守卫共用；给受保护子路由套
`RequirePermission`，无权限时显示统一的 403 状态页，而不是让每个页面各自处理。

### 2. 筛选条件变化会先发一次“旧页码 + 新筛选”的请求

`users`、`sessions`、`apps`、`audit-logs` 都在 `useEffect(() => setPage(1), [...])`
里重置页码（如 `pages/access/users/index.tsx:41`）。筛选变化后的首次渲染仍使用旧
`page`，effect 执行后才重置并再次请求。

建议：把筛选/分页改为 URL search params 驱动的派生状态，或提供一个筛选 setter
同时重置 page；请求端用 `placeholderData: keepPreviousData`，列表切换不再闪烁。

### 3. 筛选、分页、Tab 状态都丢失于刷新/返回

当前没有任何页面使用 `useSearchParams`。刷新、分享链接、浏览器返回后，搜索词、
状态筛选、分页、权限页 Tab 都会回到默认值。

建议：把列表状态和图签状态迁到 URL（`?q=&status=&page=`、`?tab=`），这也会
顺带解决上一条的同步问题。

### 4. 数据路由没有错误边界

`createBrowserRouter` 的配置没有 `errorElement`，页面渲染异常时会落到 React Router
默认错误界面。

建议：增加共享 `RouteErrorPage`，并让页面级请求错误继续走现有 `ErrorState`。

### 5. `<Link><Button>` 嵌套交互元素

Dashboard、Widgets、Setup、NotFound 中存在链接包按钮（例如
`pages/auth/setup/index.tsx:91`、`pages/misc/not-found/index.tsx:21`）。
建议统一写成 `<Button component={Link} to="...">`，修复合法的交互语义和键盘行为。

### 6. 登录后使用 `window.location.assign`

`pages/auth/login/index.tsx:42,86` 用整页跳转进入 `/dashboard`，会丢失 SPA 状态，
也绕过数据路由。建议改用 `useNavigate` / `router.navigate`，并保留登录后的返回地址。

## P1：最值得先做的 UI 重构

### 7. 列表页骨架重复，先共享“行为”，不要继续拆文件

搜索、防抖、分页、空态、加载、错误、撤销确认在多个页面重复；约 35 处手工
`invalidateQueries`，39 处 `isPending` 分支，14 处 `EmptyState`。

建议新增三个共用层：

- `useListQueryState`：搜索防抖、URL 同步、分页与重置；覆盖 users / sessions /
  apps / icons / audit-logs / system-logs。
- `utils/query-keys.ts` + 按领域导出的失效 helper：消除 query key 字符串和重复的
  `['dashboard']` 失效逻辑。
- `ListToolbar` / `TablePagination` / `PageSection`：统一筛选条、分页条、卡片标题
  间距和响应式换行。

当前 `Table miw` 为 760–980px（例如 `pages/access/sessions/index.tsx:120`），窄屏
只能横向滚动到最右侧的操作列。建议为宽表设计移动端卡片/优先级列，或在工具栏
中提供“精简列”。

### 8. 仪表盘

- `components/common/ui.tsx:143` 固定 `lg:grid-cols-6`，而当前常见只有 5 个统计项，
  右侧会留下空列。应按实际项数或 `auto-fit` 排布。
- 最近动态直接展示 `auth.login`、`settings.update` 等内部 action 和 `SUCCESS` 徽章
  （`RecentActivitySection.tsx:43`），对普通用户不友好。建议增加动作/结果的中文
  映射并保留原始值作 title / 详情；时间和操作人应统一格式化。
- 统计卡片不可点击，建议将“应用/看板/用户/群组/活跃会话”链接到对应列表。

### 9. 品牌名没有真正接入 `general.siteName`

`RuntimeSettingsSync` 只更新 `document.title`（`app/providers.tsx:37-38`），
侧栏 `Brand`、登录/初始化页、通知文案仍写死 “Workspace”。
建议提供站点设置的轻量 context / hook，统一品牌名、favicon 和登录页标题；
未登录时也需要可用的站点名来源。

### 10. 审计与权限页仍偏“内部工具”

- 审计列表/详情已有原始 JSON 与字段面板，但枚举值未本地化；详情抽屉建议把
  before/after 用前后并排 diff 或可折叠 JSON 展示，并提供复制按钮。
- 权限页把总览、矩阵、有效权限、资源授权放在四个 Tab；建议 URL 保存 tab，
  矩阵固定首列权限名、支持搜索/分组折叠，有效权限提供用户搜索和“缺失/继承来源”
  解释。权限矩阵和 checkbox 列表都适合独立成可测试的展示组件。
- `pages/access/groups/GroupDetailDrawer.tsx` 仍容纳 32 项权限的完整清单；增加
  权限搜索、已选数量摘要、全选/清空和按组折叠，能明显降低长抽屉的阅读成本。

### 11. 看板编辑器

- `pages/workspace/boards/detail/index.tsx` 仍负责查询、三组 mutation、4 个弹窗状态
  和页面编排（约 300 行）。下一步应抽 `useBoardEditor`（数据/命令）与
  `useBoardDialogs`，让页面只做布局；不建议继续机械地把 JSX 切得更碎。
- `react-grid-layout` 的拖动/缩放只有指针操作（无键盘入口），缺少可访问的键盘
  替代；可给组件卡提供“前移/后移/放大/缩小”操作或说明。
- `dirty` 仅用于按钮和提示，没有 `beforeunload` / 路由离开确认；未保存布局时
  切换菜单会静默丢失。建议接入 `useBlocker` + `beforeunload`。
- 组件配置中 Markdown 等长内容在卡片里会撑开；建议统一最小/最大高度与折叠策略。

### 12. 表单、输入与颜色的一致性

- 搜索框大量依赖 `placeholder`（users / sessions / apps / icons / audit-logs /
  system-logs），没有可见 `label` 或 `aria-label`；建议统一 `SearchInput` 组件，
  补齐无障碍名称与清空按钮。
- 24 处内联 `style={{...}}`，以及重复的 `#ED4B50`、`orange.6`、`var(--mantine-color-*)`
  颜色写法。建议收口到 `theme.ts` / CSS 变量类，避免主色/主题切换时局部漏改。
- 删除确认、错误 Toast、空态文案的句式不统一；建议一个确认 helper 和一套文案
  模板。
- Login 页文案固定提示“初始管理员账号为 admin”，修改管理员后仍显示，且属于
  不必要的信息暴露；建议移除或只在首次初始化时显示。

## 建议实施顺序

1. 路由权限守卫 + `RouteErrorPage` + 登录导航（P0 1/4/6）
2. 列表状态 URL 化 + `useListQueryState` + query key/失效 helper（P0 2/3、P1 7）
3. `ListToolbar`、`TablePagination`、loading skeleton、移动端列策略（P1 7）
4. Dashboard 统计布局、操作中文化、站点品牌名（P1 8/9）
5. 审计/权限/看板编辑器的体验重构（P1 10/11/12）

验收建议：固定 1440×900 与 390×844 各走一遍，检查键盘 Tab 顺序、无权限直达、
刷新后筛选保持、长内容不撑破卡片、浅色/深色主题与自定义主色。
