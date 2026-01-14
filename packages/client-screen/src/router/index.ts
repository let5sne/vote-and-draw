import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'main',
      component: () => import('../views/MainDisplay.vue'),
    },
    {
      path: '/draw',
      name: 'draw',
      component: () => import('../views/LuckyDrawView.vue'),
    },
    {
      path: '/results',
      name: 'results',
      component: () => import('../views/VoteResultsView.vue'),
    },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('../views/AdminControl.vue'),
    },
  ],
});

export default router;
