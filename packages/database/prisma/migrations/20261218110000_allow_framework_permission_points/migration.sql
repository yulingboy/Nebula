-- 框架应用没有 apps 记录，应用功能权限点的 appId 允许为空以挂在框架下。
ALTER TABLE "app_permission_points" ALTER COLUMN "appId" DROP NOT NULL;
