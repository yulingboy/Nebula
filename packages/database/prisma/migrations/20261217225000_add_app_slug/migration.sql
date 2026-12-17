-- App 的英文标识用于工作区路由和子应用匹配。
ALTER TABLE "apps" ADD COLUMN "slug" TEXT;

UPDATE "apps"
SET "slug" = 'app-' || left(replace("id", '-', ''), 8)
WHERE "slug" IS NULL;

UPDATE "apps"
SET "slug" = 'nebula-demo'
WHERE lower("name") = 'nebula demo' AND "slug" LIKE 'app-%';

ALTER TABLE "apps" ALTER COLUMN "slug" SET NOT NULL;
CREATE UNIQUE INDEX "apps_slug_key" ON "apps"("slug");
