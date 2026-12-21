import { createApp } from 'vue';
import { createPinia } from 'pinia';
import App from './App.vue';
import router from './router';
import { registerUnauthorizedHandler } from './api/client';
import { useAuthStore } from './stores/auth';
import { useThemeStore } from './stores/theme';
import './styles/main.css';

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);

const themeStore = useThemeStore(pinia);
themeStore.init();

const authStore = useAuthStore(pinia);
registerUnauthorizedHandler(() => {
  authStore.clearSession();
  if (router.currentRoute.value.name !== 'login') {
    void router.push({ name: 'login' });
  }
});

app.mount('#app');
