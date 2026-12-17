import { randomInt } from 'node:crypto';
import { DEFAULT_AVATAR_PATHS } from '@workspace/contracts';

/** 新用户和恢复默认头像时由后端随机选择并持久化一个默认头像。 */
export function randomDefaultAvatar(): string {
  return DEFAULT_AVATAR_PATHS[randomInt(DEFAULT_AVATAR_PATHS.length)]!;
}
