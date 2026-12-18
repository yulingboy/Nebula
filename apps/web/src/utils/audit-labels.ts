const ACTION_LABELS: Record<string, string> = {
  'app.access.update': '更新应用授权',
  'app.create': '创建应用',
  'app.delete': '删除应用',
  'app.owner.transfer': '转移应用所有者',
  'app.update': '修改应用',
  'audit.export': '导出审计日志',
  'auth.login': '登录',
  'auth.session.ended': '会话结束',
  'category.create': '创建分类',
  'category.delete': '删除分类',
  'category.update': '修改分类',
  'group.create': '创建群组',
  'group.delete': '删除群组',
  'group.members.update': '更新群组成员',
  'group.permissions.update': '更新群组权限',
  'group.update': '修改群组',
  'icon.delete': '删除图标',
  'icon.upload': '上传图标',
  'job.run': '执行任务',
  'session.revoke': '撤销会话',
  'settings.update': '修改系统设置',
  'setup.complete': '完成初始化',
  'setup.failed': '初始化失败',
  'setup.initialized': '初始化完成',
  'user.create': '创建用户',
  'permission.point.create': '新增应用权限点',
  'permission.point.update': '修改应用权限点',
  'permission.point.delete': '删除应用权限点',
  'user.avatar.update': '更换头像',
  'user.delete': '删除用户',
  'user.disable': '禁用用户',
  'user.enable': '启用用户',
  'user.update': '修改用户',
  'widget.create': '新增小组件',
  'widget.update': '修改小组件',
  'widget.delete': '删除小组件',
};

const STATUS_LABELS: Record<string, string> = {
  SUCCESS: '成功',
  FAILURE: '失败',
  DENIED: '已拒绝',
};

export function formatAuditAction(action: string): string {
  return ACTION_LABELS[action] ?? action;
}

export function formatAuditStatus(status: string): string {
  return STATUS_LABELS[status] ?? status;
}
