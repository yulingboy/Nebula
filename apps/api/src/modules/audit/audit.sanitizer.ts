const sensitiveKeyPattern =
  /(password|passwd|secret|token|cookie|authorization|api[-_]?key|credential|private[-_]?key)/i;

/**
 * 审计快照的最后一道防线：即使调用方传入原始对象，也不允许秘密值落库。
 * 业务代码仍应优先使用字段白名单构造快照。
 */
export function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 8) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => redactSensitive(item, depth + 1));
  if (typeof value === 'object') {
    const output: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) {
      output[key] = sensitiveKeyPattern.test(key)
        ? '[REDACTED]'
        : redactSensitive(child, depth + 1);
    }
    return output;
  }
  if (typeof value === 'bigint') return value.toString();
  return value;
}

export function toAuditJson(value: unknown): unknown {
  if (value === undefined) return undefined;
  return redactSensitive(JSON.parse(JSON.stringify(value)) as unknown);
}
