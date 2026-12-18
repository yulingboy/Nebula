CREATE TABLE "app_permission_points" (
    "id" TEXT NOT NULL,
    "appId" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "permission" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "app_permission_points_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "app_permission_points_appId_module_permission_key"
ON "app_permission_points"("appId", "module", "permission");

CREATE INDEX "app_permission_points_appId_idx" ON "app_permission_points"("appId");
CREATE INDEX "app_permission_points_module_idx" ON "app_permission_points"("module");

ALTER TABLE "app_permission_points"
ADD CONSTRAINT "app_permission_points_appId_fkey"
FOREIGN KEY ("appId") REFERENCES "apps"("id") ON DELETE CASCADE ON UPDATE CASCADE;
