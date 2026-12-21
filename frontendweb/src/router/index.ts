import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/dashboard' },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/auth/LoginView.vue'),
      meta: { guestOnly: true, title: 'Sign in' },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/auth/RegisterView.vue'),
      meta: { guestOnly: true, title: 'Create account' },
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: () => import('@/views/DashboardView.vue'),
      meta: { requiresAuth: true, requiresDashboard: true, title: 'Dashboard' },
    },
    {
      path: '/communities',
      name: 'communities',
      component: () => import('@/views/communities/CommunitiesView.vue'),
      meta: { requiresAuth: true, requiresDashboard: true, title: 'Communities' },
    },
    {
      path: '/communities/:id',
      name: 'community-detail',
      component: () => import('@/views/communities/CommunityDetailView.vue'),
      meta: { requiresAuth: true, requiresDashboard: true, title: 'Community detail' },
    },
    {
      path: '/schedules',
      name: 'schedules',
      component: () => import('@/views/schedules/SchedulesView.vue'),
      meta: { requiresAuth: true, requiresDashboard: true, title: 'Running schedules' },
    },
    {
      path: '/schedules/:id',
      name: 'schedule-detail',
      component: () => import('@/views/schedules/ScheduleDetailView.vue'),
      meta: { requiresAuth: true, requiresDashboard: true, title: 'Schedule detail' },
    },
    {
      path: '/recurring-schedules',
      name: 'recurring-schedules',
      component: () => import('@/views/recurring/RecurringSchedulesView.vue'),
      meta: { requiresAuth: true, requiresDashboard: true, title: 'Recurring rules' },
    },
    {
      path: '/recurring-schedules/:id',
      name: 'recurring-detail',
      component: () => import('@/views/recurring/RecurringDetailView.vue'),
      meta: { requiresAuth: true, requiresDashboard: true, title: 'Recurring rule detail' },
    },
    {
      path: '/events',
      name: 'events',
      component: () => import('@/views/events/EventsView.vue'),
      meta: { requiresAuth: true, requiresDashboard: true, title: 'Events' },
    },
    {
      path: '/events/:id',
      name: 'event-detail',
      component: () => import('@/views/events/EventDetailView.vue'),
      meta: { requiresAuth: true, requiresDashboard: true, title: 'Event detail' },
    },
    {
      path: '/users',
      name: 'users',
      component: () => import('@/views/users/UsersView.vue'),
      meta: { requiresAuth: true, requiresDashboard: true, title: 'Users & roles' },
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('@/views/settings/SettingsView.vue'),
      meta: { requiresAuth: true, requiresDashboard: true, title: 'Profile & security' },
    },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
  ],
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.initialized) {
    await auth.hydrate();
  }

  if (auth.isAuthenticated && !auth.canAccessDashboard) {
    auth.clearSession();
    if (to.name !== 'login') {
      return { name: 'login', query: { reason: 'member_mobile_only' } };
    }
    return true;
  }

  if (to.meta.guestOnly && auth.isAuthenticated) {
    return '/dashboard';
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { redirect: to.fullPath } };
  }

  return true;
});

router.afterEach((to) => {
  const pageTitle = typeof to.meta.title === 'string' ? to.meta.title : 'Operations';
  document.title = `${pageTitle} | Awurawurun`;
});

export default router;
