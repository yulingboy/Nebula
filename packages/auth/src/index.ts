import type { DatabaseClient } from '@workspace/database';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';

export { hashPassword, verifyPassword } from 'better-auth/crypto';

/**
 * Better Auth 只使用其中这些方法。显式声明结构，便于用 Redis 或测试替身实现。
 */
export interface AuthSecondaryStorage {
  get: (key: string) => Promise<unknown>;
  set: (key: string, value: string, ttl?: number) => Promise<unknown>;
  delete: (key: string) => Promise<string | void | null>;
  getAndDelete: (key: string) => Promise<unknown>;
  increment: (key: string, ttl: number) => Promise<number>;
}

export interface AuthSessionEvent {
  userId: string;
  sessionId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface CreateWorkspaceAuthOptions {
  db: DatabaseClient;
  baseURL: string;
  secret: string;
  trustedOrigins: string[];
  secondaryStorage?: AuthSecondaryStorage;
  onSessionCreated?: (event: AuthSessionEvent) => Promise<void> | void;
  onSessionDeleted?: (event: AuthSessionEvent) => Promise<void> | void;
}

/**
 * 认证配置保留 Session 数据库记录、关闭 Cookie 缓存，并可选接入 Redis 辅助存储。
 * 公开注册路由在 API 入口显式关闭；账号由初始 seed 或服务端受控流程创建。
 */
export function createWorkspaceAuth(options: CreateWorkspaceAuthOptions) {
  return betterAuth({
    appName: 'Workspace',
    baseURL: options.baseURL,
    basePath: '/api/auth',
    secret: options.secret,
    trustedOrigins: options.trustedOrigins,
    database: prismaAdapter(options.db, { provider: 'postgresql' }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      disableSignUp: false,
      autoSignIn: false,
      requireEmailVerification: false,
    },
    session: {
      storeSessionInDatabase: true,
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: false },
    },
    rateLimit: {
      enabled: true,
      ...(options.secondaryStorage ? { storage: 'secondary-storage' as const } : {}),
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-up/email': { window: 60, max: 3 },
        '/forget-password': { window: 60, max: 3 },
      },
    },
    ...(options.secondaryStorage ? { secondaryStorage: options.secondaryStorage } : {}),
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const user = await options.db.user.findUnique({
              where: { id: session.userId },
              select: { disabledAt: true },
            });
            // 被禁用的账号不能建立新会话；已有会话也会在禁用时撤销。
            return Boolean(user && !user.disabledAt);
          },
          after: async (session) => {
            await options.onSessionCreated?.({
              userId: session.userId,
              sessionId: session.id,
              ipAddress: session.ipAddress,
              userAgent: session.userAgent,
            });
          },
        },
        delete: {
          after: async (session) => {
            await options.onSessionDeleted?.({
              userId: session.userId,
              sessionId: session.id,
              ipAddress: session.ipAddress,
              userAgent: session.userAgent,
            });
          },
        },
      },
    },
  });
}

export type WorkspaceAuth = ReturnType<typeof createWorkspaceAuth>;
