<script setup lang="ts">
import { Mail, Sparkles, UsersRound } from 'lucide-vue-next';
import { teamMembers } from '../store';

function statusClass(status: string) {
  return status === '在线' ? 'online' : status === '专注中' ? 'focus' : 'away';
}
</script>

<template>
  <div class="view-stack">
    <section class="panel">
      <header class="panel-header team-header">
        <div>
          <h2>团队成员</h2>
          <p>认识正在一起把想法变成现实的人。</p>
        </div>
        <span class="member-count"><UsersRound :size="15" /> {{ teamMembers.length }} 位成员</span>
      </header>
      <div class="team-grid">
        <article v-for="member in teamMembers" :key="member.email" class="member-card">
          <div class="member-top">
            <span class="member-avatar" :style="{ background: member.color }">
              {{ member.name.slice(0, 1) }}
            </span>
            <span class="status-chip" :class="statusClass(member.status)">
              <span class="status-dot" />
              {{ member.status }}
            </span>
          </div>
          <h3>{{ member.name }}</h3>
          <p class="member-role">{{ member.role }}</p>
          <a class="mail-link" :href="`mailto:${member.email}`">
            <Mail :size="14" />
            {{ member.email }}
          </a>
        </article>
      </div>
    </section>

    <section class="team-note-panel">
      <span class="team-note-icon"><Sparkles :size="20" /></span>
      <div>
        <h3>演示应用 · 纯前端数据</h3>
        <p>
          这个子应用使用 Vue 3 + Vite 构建，不依赖主系统接口。成员、项目和笔记都来自本地演示数据，
          你可以放心点击和修改，不会影响真实团队。
        </p>
      </div>
    </section>
  </div>
</template>
