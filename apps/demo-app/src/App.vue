<script setup lang="ts">
import { computed } from 'vue';
import {
  LayoutDashboard,
  ListChecks,
  LogOut,
  Moon,
  NotebookPen,
  RotateCcw,
  Sparkles,
  Sun,
  UsersRound,
} from 'lucide-vue-next';
import { RouterView, useRoute, useRouter } from 'vue-router';
import { bridgeState, reportAuthRequired } from './bridge';
import { resetDemo, state, toggleTheme } from './store';

const navItems = [
  { to: '/overview', label: '概览', icon: LayoutDashboard },
  { to: '/board', label: '任务看板', icon: ListChecks },
  { to: '/notes', label: '笔记', icon: NotebookPen },
  { to: '/team', label: '团队', icon: UsersRound },
] as const;

const route = useRoute();
const router = useRouter();
const activeLabel = computed(
  () => navItems.find((item) => item.to === route.path)?.label ?? '概览',
);
const dateLabel = new Intl.DateTimeFormat('zh-CN', {
  month: 'long',
  day: 'numeric',
  weekday: 'long',
}).format(new Date());

function simulateExpiredSession() {
  reportAuthRequired(route.fullPath);
}
</script>

<template>
  <div class="demo-app" :data-theme="state.theme">
    <aside class="sidebar">
      <div class="brand">
        <span class="brand-mark"><Sparkles :size="21" /></span>
        <div>
          <strong>Nebula Demo</strong>
          <span>星云演示台</span>
        </div>
      </div>

      <p class="sidebar-label">我的工作区</p>
      <nav class="side-nav" aria-label="演示应用导航">
        <button
          v-for="item in navItems"
          :key="item.to"
          type="button"
          class="nav-item"
          :class="{ active: route.path === item.to }"
          :aria-current="route.path === item.to ? 'page' : undefined"
          @click="router.push(item.to)"
        >
          <component :is="item.icon" :size="18" :stroke-width="1.8" />
          <span>{{ item.label }}</span>
          <span v-if="item.to === '/board'" class="nav-count">{{ state.tasks.length }}</span>
        </button>
      </nav>

      <div class="sidebar-tip">
        <Sparkles :size="16" />
        <p>这是一个独立的 Vue 演示子应用。</p>
        <span>所有改动仅保存在此浏览器</span>
      </div>

      <div class="sidebar-footer">
        <button
          v-if="bridgeState.connected"
          type="button"
          class="reset-button session-button"
          @click="simulateExpiredSession"
        >
          <LogOut :size="14" />
          模拟会话过期
        </button>
        <button type="button" class="reset-button" @click="resetDemo">
          <RotateCcw :size="14" />
          重置演示数据
        </button>
        <div class="profile">
          <span class="profile-avatar">星</span>
          <div>
            <strong>演示管理员</strong>
            <span>本地演示账号</span>
          </div>
        </div>
      </div>
    </aside>

    <section class="app-main">
      <header class="topbar">
        <div>
          <span class="topbar-kicker">NEBULA DEMO</span>
          <h1>{{ activeLabel }}</h1>
        </div>
        <div class="topbar-actions">
          <span class="date-chip">{{ dateLabel }}</span>
          <span class="demo-pill"><span class="demo-dot" />本地演示</span>
          <button
            type="button"
            class="icon-button"
            :aria-label="state.theme === 'light' ? '切换到深色主题' : '切换到浅色主题'"
            :title="state.theme === 'light' ? '切换到深色主题' : '切换到浅色主题'"
            @click="toggleTheme"
          >
            <component :is="state.theme === 'light' ? Moon : Sun" :size="18" />
          </button>
        </div>
      </header>

      <main class="content">
        <RouterView />
      </main>
    </section>

    <div v-if="bridgeState.redirecting" class="redirect-overlay" role="status">
      <span class="redirect-spinner" />
      <strong>登录状态已过期</strong>
      <p>正在前往统一登录页面，登录后会回到当前应用和路由。</p>
    </div>
  </div>
</template>
