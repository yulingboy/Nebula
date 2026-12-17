import { createRouter, createWebHistory } from 'vue-router';
import OverviewView from './components/OverviewView.vue';
import TaskBoardView from './components/TaskBoardView.vue';
import NotesView from './components/NotesView.vue';
import TeamView from './components/TeamView.vue';

declare module 'vue-router' {
  interface RouteMeta {
    title?: string;
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', redirect: '/overview' },
    { path: '/overview', component: OverviewView, meta: { title: '概览' } },
    { path: '/board', component: TaskBoardView, meta: { title: '任务看板' } },
    { path: '/notes', component: NotesView, meta: { title: '笔记' } },
    { path: '/team', component: TeamView, meta: { title: '团队' } },
    { path: '/:pathMatch(.*)*', redirect: '/overview' },
  ],
  scrollBehavior: () => ({ top: 0 }),
});

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : 'Nebula Demo';
  document.title = `${title} · 星云演示台`;
});

export default router;
