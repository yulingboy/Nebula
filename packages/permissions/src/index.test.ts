import { describe, expect, test } from 'bun:test';
import {
  ALL_PERMISSION_IDS,
  DEFAULT_MEMBER_PERMISSIONS,
  accessLevelSatisfies,
  isKnownPermission,
  sanitizePermissions,
} from './index';

describe('permission catalog', () => {
  test('contains unique permissions and valid defaults', () => {
    expect(new Set(ALL_PERMISSION_IDS).size).toBe(ALL_PERMISSION_IDS.length);
    for (const permission of DEFAULT_MEMBER_PERMISSIONS) {
      expect(isKnownPermission(permission)).toBe(true);
    }
    expect(isKnownPermission('role:manage')).toBe(false);
  });

  test('drops unknown permissions while keeping a stable order', () => {
    expect(sanitizePermissions(['app:list', 'unknown', 'app:list'])).toEqual(['app:list']);
  });

  test('access levels are ordered', () => {
    expect(accessLevelSatisfies('MANAGE', 'EDIT')).toBe(true);
    expect(accessLevelSatisfies('VIEW', 'EDIT')).toBe(false);
  });
});
