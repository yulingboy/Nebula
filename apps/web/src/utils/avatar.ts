import { DEFAULT_AVATAR_PATHS } from '@workspace/contracts';

export interface DefaultAvatar {
  path: (typeof DEFAULT_AVATAR_PATHS)[number];
  name: string;
}

export const DEFAULT_AVATARS: DefaultAvatar[] = [
  { path: '/avatars/avatar-01.svg', name: '小狐' },
  { path: '/avatars/avatar-02.svg', name: '小猫' },
  { path: '/avatars/avatar-03.svg', name: '熊猫' },
  { path: '/avatars/avatar-04.svg', name: '小蛙' },
  { path: '/avatars/avatar-05.svg', name: '考拉' },
  { path: '/avatars/avatar-06.svg', name: '猫头鹰' },
  { path: '/avatars/avatar-07.svg', name: '章鱼' },
  { path: '/avatars/avatar-08.svg', name: '独角兽' },
  { path: '/avatars/avatar-09.svg', name: '蜜蜂' },
  { path: '/avatars/avatar-10.svg', name: '鲸鱼' },
  { path: '/avatars/avatar-11.svg', name: '小鸡' },
  { path: '/avatars/avatar-12.svg', name: '小兔' },
];

/** 未设置头像的用户按用户 ID 稳定分配一个默认头像，避免每次刷新随机变化。 */
export function defaultAvatarForUser(userId: string): string {
  let hash = 0;
  for (const char of userId) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return DEFAULT_AVATAR_PATHS[Math.abs(hash) % DEFAULT_AVATAR_PATHS.length]!;
}

export function resolveAvatarSrc(user: { id: string; image?: string | null }): string {
  return user.image || defaultAvatarForUser(user.id);
}
