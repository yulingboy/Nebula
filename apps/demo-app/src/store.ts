import { reactive, watch } from 'vue';

export type ViewName = 'overview' | 'board' | 'notes' | 'team';
export type TaskStatus = 'todo' | 'doing' | 'done';
export type TaskPriority = 'high' | 'medium' | 'low';
export type Theme = 'light' | 'dark';

export interface Task {
  id: string;
  title: string;
  projectId: string;
  status: TaskStatus;
  priority: TaskPriority;
  due: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface DemoState {
  view: ViewName;
  theme: Theme;
  tasks: Task[];
  notes: Note[];
  selectedNoteId: string | null;
}

export const projects = [
  {
    id: 'portal',
    name: '星云门户改版',
    description: '首页布局、导航与信息层级',
    color: '#7a5cf0',
  },
  {
    id: 'apps',
    name: '应用中心接入',
    description: '让团队的工具出现在同一个入口',
    color: '#1b9b7c',
  },
  {
    id: 'knowledge',
    name: '团队知识库',
    description: '沉淀流程、模板与常见问题',
    color: '#d58927',
  },
] as const;

export const teamMembers = [
  {
    name: '林知夏',
    role: '产品设计',
    email: 'zhixia@nebula.local',
    status: '在线',
    color: '#7a5cf0',
  },
  {
    name: '周景行',
    role: '前端工程师',
    email: 'jingxing@nebula.local',
    status: '专注中',
    color: '#1b9b7c',
  },
  {
    name: '陈默',
    role: '后端工程师',
    email: 'chenmo@nebula.local',
    status: '在线',
    color: '#d58927',
  },
  {
    name: '苏遥',
    role: '运营与支持',
    email: 'suyao@nebula.local',
    status: '离线',
    color: '#d35c79',
  },
];

export const activities = [
  {
    who: '林知夏',
    action: '完成了设计走查',
    target: '星云门户改版',
    time: '12 分钟前',
    color: '#7a5cf0',
  },
  {
    who: '周景行',
    action: '评论了',
    target: '首页小组件交互',
    time: '38 分钟前',
    color: '#1b9b7c',
  },
  { who: '陈默', action: '接入了新工具', target: 'Grafana', time: '1 小时前', color: '#d58927' },
  { who: '苏遥', action: '更新了', target: '团队知识库', time: '2 小时前', color: '#d35c79' },
];

export const weekDays = ['一', '二', '三', '四', '五', '六', '日'];

const STORAGE_PREFIX = 'nebula-demo:';

const seedTasks: Task[] = [
  {
    id: 'task-1',
    title: '整理新成员权限清单',
    projectId: 'portal',
    status: 'todo',
    priority: 'high',
    due: '今天',
  },
  {
    id: 'task-2',
    title: '接入 Grafana 示例应用',
    projectId: 'apps',
    status: 'doing',
    priority: 'medium',
    due: '今天',
  },
  {
    id: 'task-3',
    title: '评审首页小组件交互',
    projectId: 'portal',
    status: 'doing',
    priority: 'high',
    due: '明天',
  },
  {
    id: 'task-4',
    title: '更新演示数据说明',
    projectId: 'knowledge',
    status: 'done',
    priority: 'low',
    due: '昨天',
  },
  {
    id: 'task-5',
    title: '梳理成员分组规则',
    projectId: 'knowledge',
    status: 'todo',
    priority: 'medium',
    due: '本周',
  },
  {
    id: 'task-6',
    title: '准备演示环境账号',
    projectId: 'apps',
    status: 'done',
    priority: 'medium',
    due: '昨天',
  },
];

const seedNotes: Note[] = [
  {
    id: 'note-1',
    title: '欢迎来到 Nebula Demo',
    content:
      '这是一个独立的 Vue 演示子应用，用来展示嵌入 Nebula 应用标签页后的完整工作体验。\n\n你可以在这里体验任务看板、笔记和主题切换。所有修改都会保存在当前浏览器，不会影响主系统的数据。',
    updatedAt: '刚刚',
  },
  {
    id: 'note-2',
    title: '演示脚本',
    content:
      '1. 在左侧的「任务看板」里拖动卡片，观察状态变化。\n2. 新建一个任务，填写标题后按回车。\n3. 到「笔记」里试试自动保存。\n4. 点击右下角头像旁的月亮/太阳切换主题。',
    updatedAt: '今天',
  },
];

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // 本地存储不可用时只保留内存状态。
  }
}

export const state = reactive<DemoState>({
  view: read<ViewName>('view', 'overview'),
  theme: read<Theme>('theme', 'light'),
  tasks: read<Task[]>('tasks', seedTasks),
  notes: read<Note[]>('notes', seedNotes),
  selectedNoteId: null,
});

state.selectedNoteId = state.notes[0]?.id ?? null;

watch(
  () => state.tasks,
  (tasks) => write('tasks', tasks),
  { deep: true },
);
watch(
  () => state.notes,
  (notes) => write('notes', notes),
  { deep: true },
);
watch(
  () => state.theme,
  (theme) => write('theme', theme),
);
watch(
  () => state.view,
  (view) => write('view', view),
);

function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function setView(view: ViewName) {
  state.view = view;
}

export function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
}

export function toggleTask(id: string) {
  const task = state.tasks.find((item) => item.id === id);
  if (task) task.status = task.status === 'done' ? 'todo' : 'done';
}

export function cycleTask(id: string) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return;
  const order: TaskStatus[] = ['todo', 'doing', 'done'];
  task.status = order[(order.indexOf(task.status) + 1) % order.length]!;
}

export function deleteTask(id: string) {
  state.tasks = state.tasks.filter((task) => task.id !== id);
}

export function addTask(title: string, projectId: string, priority: TaskPriority) {
  const trimmed = title.trim();
  if (!trimmed) return;
  state.tasks.unshift({
    id: newId('task'),
    title: trimmed,
    projectId,
    priority,
    status: 'todo',
    due: '今天',
  });
}

export function addNote() {
  const note: Note = {
    id: newId('note'),
    title: '未命名笔记',
    content: '',
    updatedAt: '刚刚',
  };
  state.notes.unshift(note);
  state.selectedNoteId = note.id;
}

export function deleteNote(id: string) {
  state.notes = state.notes.filter((note) => note.id !== id);
  if (state.selectedNoteId === id) state.selectedNoteId = state.notes[0]?.id ?? null;
}

export function resetDemo() {
  state.tasks = structuredClone(seedTasks);
  state.notes = structuredClone(seedNotes);
  state.selectedNoteId = state.notes[0]?.id ?? null;
  state.view = 'overview';
}
