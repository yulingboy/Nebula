-- 默认头像由后端分配并持久化，不再依赖前端按用户 ID 临时派生。
UPDATE "users"
SET "image" = '/avatars/avatar-' || lpad((1 + floor(random() * 12))::int::text, 2, '0') || '.svg'
WHERE "image" IS NULL OR btrim("image") = '';
