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

export function resolveAvatarSrc(user: { id: string; image?: string | null }): string {
  return user.image || DEFAULT_AVATAR_PATHS[0]!;
}
