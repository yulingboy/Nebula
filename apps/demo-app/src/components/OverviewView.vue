<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  ArrowRight,
  Check,
  CircleCheck,
  Clock,
  ListChecks,
  Sparkles,
  UsersRound,
} from 'lucide-vue-next';
import { activities, projects, state, teamMembers, toggleTask } from '../store';

const router = useRouter();
const total = computed(() => state.tasks.length);
const done = computed(() => state.tasks.filter((task) => task.status === 'done').length);
const doing = computed(() => state.tasks.filter((task) => task.status === 'doing').length);
const progress = computed(() => (total.value ? Math.round((done.value / total.value) * 100) : 0));
const todayTasks = computed(() =>
  state.tasks.filter((task) => task.due === '今天' && task.status !== 'done').slice(0, 4),
);
const openToday = computed(
  () => state.tasks.filter((task) => task.due === '今天' && task.status !== 'done').length,
);
const projectSummary = computed(() =>
  projects.map((project) => {
    const tasks = state.tasks.filter((task) => task.projectId === project.id);
    const completed = tasks.filter((task) => task.status === 'done').length;
    return {
      ...project,
      completed,
      progress: tasks.length ? Math.round((completed / tasks.length) * 100) : 0,
      total: tasks.length,
    };
  }),
);

const greeting = (() => {
  const hour = new Date().getHours();
  if (hour < 12) return '早上好';
  if (hour < 18) return '下午好';
  return '晚上好';
})();
const todayDate = new Intl.DateTimeFormat('zh-CN', {
  month: 'long',
  day: 'numeric',
  weekday: 'long',
}).format(new Date());

const priorityLabel = { high: '高优先级', medium: '中优先级', low: '低优先级' } as const;

function projectName(id: string) {
  return projects.find((project) => project.id === id)?.name ?? '未分组';
}
function projectColor(id: string) {
  return projects.find((project) => project.id === id)?.color ?? '#7a5cf0';
}
</script>

<template>
  <div class="view-stack">
    <section class="hero-panel">
      <div class="hero-copy">
        <span class="eyebrow-light">{{ todayDate }}</span>
        <h2>{{ greeting }}，演示管理员 <Sparkles :size="22" /></h2>
        <p>今天有 {{ openToday }} 项任务等待处理，先从最重要的一件开始。</p>
        <button type="button" class="button button-on-dark" @click="router.push('/board')">
          打开任务看板
          <ArrowRight :size="16" />
        </button>
      </div>
      <div class="hero-progress">
        <div
          class="progress-orbit"
          :style="{ background: `conic-gradient(#ffffff ${progress}%, rgba(255,255,255,.18) 0)` }"
        >
          <div class="progress-core">
            <strong>{{ progress }}%</strong>
            <span>整体完成</span>
          </div>
        </div>
        <p>每一步，都在让团队更接近目标。</p>
      </div>
    </section>

    <div class="stats-grid">
      <article class="stat-card">
        <span class="stat-icon lavender"><Clock :size="20" /></span>
        <div>
          <span class="stat-label">进行中</span>
          <strong>{{ doing }}</strong>
          <span class="stat-note">共 {{ total }} 个任务</span>
        </div>
      </article>
      <article class="stat-card">
        <span class="stat-icon mint"><CircleCheck :size="20" /></span>
        <div>
          <span class="stat-label">已完成</span>
          <strong>{{ done }}</strong>
          <span class="stat-note">完成率 {{ progress }}%</span>
        </div>
      </article>
      <article class="stat-card">
        <span class="stat-icon amber"><UsersRound :size="20" /></span>
        <div>
          <span class="stat-label">团队成员</span>
          <strong>{{ teamMembers.length }}</strong>
          <span class="stat-note">来自 3 个协作小组</span>
        </div>
      </article>
    </div>

    <div class="dashboard-grid">
      <section class="panel task-panel">
        <header class="panel-header">
          <div>
            <h3>今日任务</h3>
            <p>先完成最有价值的一件事</p>
          </div>
          <button type="button" class="text-button" @click="router.push('/board')">
            查看看板
            <ArrowRight :size="14" />
          </button>
        </header>

        <div v-if="todayTasks.length" class="task-list">
          <div v-for="task in todayTasks" :key="task.id" class="task-row">
            <button
              type="button"
              class="check-button"
              :aria-label="`完成任务：${task.title}`"
              @click="toggleTask(task.id)"
            >
              <Check :size="14" />
            </button>
            <span class="task-title">{{ task.title }}</span>
            <span class="project-tag">
              <span class="project-dot" :style="{ background: projectColor(task.projectId) }" />
              {{ projectName(task.projectId) }}
            </span>
            <span class="priority-tag" :class="`priority-${task.priority}`">
              {{ priorityLabel[task.priority] }}
            </span>
          </div>
        </div>
        <div v-else class="empty-block">
          <CircleCheck :size="22" />
          <p>今天的任务都完成了，出去走走吧。</p>
        </div>
      </section>

      <div class="dashboard-side">
        <section class="panel">
          <header class="panel-header">
            <div>
              <h3>项目进度</h3>
              <p>把进展看清楚</p>
            </div>
            <ListChecks :size="17" class="panel-muted-icon" />
          </header>
          <div class="project-list">
            <div v-for="project in projectSummary" :key="project.id" class="project-row">
              <div class="project-heading">
                <span class="project-dot" :style="{ background: project.color }" />
                <span>{{ project.name }}</span>
                <strong>{{ project.progress }}%</strong>
              </div>
              <div class="progress-track">
                <span
                  class="progress-fill"
                  :style="{ width: `${project.progress}%`, background: project.color }"
                />
              </div>
              <span class="project-caption"
                >{{ project.completed }} / {{ project.total }} 个任务完成</span
              >
            </div>
          </div>
        </section>

        <section class="panel">
          <header class="panel-header">
            <div>
              <h3>最近动态</h3>
              <p>团队刚刚发生了什么</p>
            </div>
          </header>
          <div class="activity-list">
            <div v-for="item in activities" :key="`${item.who}-${item.time}`" class="activity-row">
              <span class="activity-avatar" :style="{ background: item.color }">
                {{ item.who.slice(0, 1) }}
              </span>
              <p>
                <strong>{{ item.who }}</strong>
                {{ item.action }}
                <strong>{{ item.target }}</strong>
              </p>
              <small>{{ item.time }}</small>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
