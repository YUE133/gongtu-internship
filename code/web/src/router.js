import { createRouter, createWebHistory } from 'vue-router';
import Login from './views/Login.vue';
import StudentHome from './views/StudentHome.vue';
import TeacherHome from './views/TeacherHome.vue';
import { getUser } from './api.js';

const routes = [
  { path: '/', redirect: '/login' },
  { path: '/login', component: Login },
  { path: '/student', component: StudentHome, meta: { role: 'student' } },
  { path: '/teacher', component: TeacherHome, meta: { role: 'teacher' } },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach((to) => {
  if (to.path === '/login') return true;
  const user = getUser();
  if (!user) return '/login';
  if (to.meta.role === 'student' && !user.roles.includes('student')) return '/teacher';
  if (to.meta.role === 'teacher' && !user.roles.some((r) => ['school_teacher', 'counselor', 'admin'].includes(r))) {
    return '/student';
  }
  return true;
});

export default router;
