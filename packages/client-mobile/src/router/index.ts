import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: () => import('../views/HomeView.vue'),
    },
    {
      path: '/vote',
      name: 'vote',
      component: () => import('../views/VoteView.vue'),
    },
    {
      path: '/result',
      name: 'result',
      component: () => import('../views/ResultView.vue'),
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('../views/ProfileView.vue'),
    },
    {
      path: '/scan-login',
      name: 'scan-login',
      component: () => import('../views/ScanLoginView.vue'),
    },
    {
      path: '/shake',
      name: 'shake',
      component: () => import('../views/ShakeView.vue'),
    },
  ],
});

export default router;
