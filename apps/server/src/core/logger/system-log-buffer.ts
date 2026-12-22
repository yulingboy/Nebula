export interface SystemLogEntry {
  id: number;
  time: number;
  level: string;
  message: string;
  context?: string;
  requestId?: string;
  method?: string;
  url?: string;
  statusCode?: number;
  responseTime?: number;
  error?: string;
}

const levelLabels: Record<number, string> = {
  10: 'trace',
  20: 'debug',
  30: 'info',
  40: 'warn',
  50: 'error',
  60: 'fatal',
};

function shortText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  return value.length > 500 ? `${value.slice(0, 500)}…` : value;
}

/**
 * 受保护的进程内日志环形缓冲。只保留最近 N 条，重启即清空。
 * 它不是持久化日志存储；界面会明确说明这一限制。
 */
export class SystemLogBuffer {
  private readonly entries: SystemLogEntry[] = [];
  private nextId = 1;

  constructor(private maxEntries = 1000) {}

  get capacity() {
    return this.maxEntries;
  }

  resize(capacity: number) {
    this.maxEntries = capacity;
    if (this.entries.length > capacity) this.entries.splice(0, this.entries.length - capacity);
  }

  write(line: string): void {
    for (const text of line.split('\n')) {
      if (!text.trim()) continue;
      try {
        const record = JSON.parse(text) as Record<string, unknown>;
        const req = (record.req ?? {}) as Record<string, unknown>;
        const res = (record.res ?? {}) as Record<string, unknown>;
        const err = (record.err ?? {}) as Record<string, unknown>;
        const rawLevel = typeof record.level === 'number' ? record.level : 30;
        const entry: SystemLogEntry = {
          id: this.nextId++,
          time: typeof record.time === 'number' ? record.time : Date.now(),
          level: levelLabels[rawLevel] ?? String(record.level ?? 'info'),
          message: shortText(record.msg) ?? '',
        };
        const context = shortText(record.context);
        const requestId = shortText(record.requestId);
        const method = shortText(req.method);
        const url = shortText(req.url);
        const error = shortText(err.message);
        if (context) entry.context = context;
        if (requestId) entry.requestId = requestId;
        if (method) entry.method = method;
        if (url) entry.url = url;
        if (typeof res.statusCode === 'number') entry.statusCode = res.statusCode;
        if (typeof record.responseTime === 'number') entry.responseTime = record.responseTime;
        if (error) entry.error = error;
        this.entries.push(entry);
        if (this.entries.length > this.capacity) this.entries.shift();
      } catch {
        // 非 JSON 日志不会进入缓冲，避免污染查询结果。
      }
    }
  }

  list(options: {
    level?: string;
    search?: string;
    limit: number;
    before?: number;
  }): SystemLogEntry[] {
    const search = options.search?.toLowerCase();
    return [...this.entries]
      .reverse()
      .filter((entry) => options.before === undefined || entry.id < options.before)
      .filter((entry) => !options.level || entry.level === options.level)
      .filter(
        (entry) =>
          !search ||
          entry.message.toLowerCase().includes(search) ||
          entry.url?.toLowerCase().includes(search) ||
          entry.requestId?.toLowerCase().includes(search),
      )
      .slice(0, options.limit);
  }

  size(): number {
    return this.entries.length;
  }
}

export const systemLogBuffer = new SystemLogBuffer();
