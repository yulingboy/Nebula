<script setup lang="ts">
import { ref } from 'vue';
import {
  ArrowRight,
  Circle,
  CircleCheck,
  Clock,
  GripVertical,
  Plus,
  Trash2,
} from 'lucide-vue-next';
import {
  addTask,
  cycleTask,
  deleteTask,
  projects,
  state,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '../store';

const taskColumns = [
  { id: 'todo', label: '待处理', description: '还没开始的事项', icon: Circle },
  { id: 'doing', label: '进行中', description: '正在推进的工作', icon: Clock },
  { id: 'done', label: '已完成', description: '最近完成的成果', icon: CircleCheck },
] as const;

const title = ref('');
const projectId = ref('portal');
const priority = ref<TaskPriority>('medium');
const draggingId = ref<string | null>(null);
const dragOverStatus = ref<TaskStatus | null>(null);

function submit() {
  if (!title.value.trim()) return;
  addTask(title.value, projectId.value, priority.value);
  title.value = '';
}

function onDragStart(event: DragEvent, task: Task) {
  draggingId.value = task.id;
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', task.id);
  }
}

function onDrop(status: TaskStatus) {
  if (draggingId.value) {
    const task = state.tasks.find((item) => item.id === draggingId.value);
    if (task) task.status = status;
  }
  draggingId.value = null;
  dragOverStatus.value = null;
}

function priorityLabel(value: TaskPriority) {
  return { high: '高', medium: '中', low: '低' }[value];
}
function projectName(id: string) {
  return projects.find((project) => project.id === id)?.name ?? '未分组';
}
function projectColor(id: string) {
  return projects.find((project) => project.id === id)?.color ?? '#7a5cf0';
}
function actionLabel(status: TaskStatus) {
  return { todo: '开始', doing: '完成', done: '重开' }[status];
}
</script>

<template>
  <div class="view-stack">
    <section class="panel composer-panel">
      <div class="composer-heading">
        <span class="section-icon"><Plus :size="17" /></span>
        <div>
          <h2>添加一个任务</h2>
          <p>写下脑子里的事，让看板替你记住。</p>
        </div>
      </div>
      <form class="composer-form" @submit.prevent="submit">
        <input
          v-model="title"
          class="field task-input"
          type="text"
          maxlength="80"
          placeholder="比如：整理本周的演示脚本…"
          aria-label="新任务标题"
        />
        <select v-model="projectId" class="field project-select" aria-label="所属项目">
          <option v-for="project in projects" :key="project.id" :value="project.id">
            {{ project.name }}
          </option>
        </select>
        <select v-model="priority" class="field priority-select" aria-label="优先级">
          <option value="high">高优先级</option>
          <option value="medium">中优先级</option>
          <option value="low">低优先级</option>
        </select>
        <button type="submit" class="button primary">
          <Plus :size="16" />
          添加任务
        </button>
      </form>
    </section>

    <div class="board-grid">
      <section
        v-for="column in taskColumns"
        :key="column.id"
        class="board-column"
        :class="[`column-${column.id}`, { 'is-drag-over': dragOverStatus === column.id }]"
        @dragover.prevent="dragOverStatus = column.id"
        @drop.prevent="onDrop(column.id)"
      >
        <header class="column-header">
          <div class="column-title">
            <component :is="column.icon" :size="18" />
            <div>
              <h2>{{ column.label }}</h2>
              <p>{{ column.description }}</p>
            </div>
          </div>
          <span class="column-count">
            {{ state.tasks.filter((task) => task.status === column.id).length }}
          </span>
        </header>

        <div class="board-stack">
          <article
            v-for="task in state.tasks.filter((item) => item.status === column.id)"
            :key="task.id"
            class="board-card"
            :class="{ dragging: draggingId === task.id }"
            draggable="true"
            @dragstart="onDragStart($event, task)"
            @dragend="
              draggingId = null;
              dragOverStatus = null;
            "
          >
            <div class="board-card-top">
              <span class="priority-tag" :class="`priority-${task.priority}`">
                {{ priorityLabel(task.priority) }}优先级
              </span>
              <GripVertical :size="15" class="drag-handle" aria-label="拖动任务" />
            </div>
            <h3>{{ task.title }}</h3>
            <div class="board-card-meta">
              <span class="project-tag">
                <span class="project-dot" :style="{ background: projectColor(task.projectId) }" />
                {{ projectName(task.projectId) }}
              </span>
              <span class="due-label"><Clock :size="12" />{{ task.due }}</span>
            </div>
            <footer class="board-card-footer">
              <button type="button" class="text-button" @click="cycleTask(task.id)">
                {{ actionLabel(task.status) }}
                <ArrowRight v-if="task.status !== 'done'" :size="14" />
              </button>
              <button
                type="button"
                class="icon-button small danger-button"
                :aria-label="`删除任务：${task.title}`"
                title="删除任务"
                @click="deleteTask(task.id)"
              >
                <Trash2 :size="15" />
              </button>
            </footer>
          </article>

          <div
            v-if="state.tasks.filter((item) => item.status === column.id).length === 0"
            class="column-empty"
          >
            <Circle :size="22" />
            <p>这里还是空的<br />拖动卡片或新建一项任务吧。</p>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
