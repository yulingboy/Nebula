-- 邀请功能已整体移除；清理旧权限目录中残留的 user:invite 授权。
DELETE FROM "group_permissions" WHERE "permission" = 'user:invite';
