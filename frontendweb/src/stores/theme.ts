import { defineStore } from 'pinia';
import { ref } from 'vue';

export type ThemeMode = 'light' | 'dark';

const THEME_KEY = 'awurun_theme';

export const useThemeStore = defineStore('theme', () => {
  const mode = ref<ThemeMode>('light');

  function applyTheme(next: ThemeMode): void {
    mode.value = next;
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
    localStorage.setItem(THEME_KEY, next);
  }

  function init(): void {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') {
      applyTheme(saved);
      return;
    }
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    applyTheme(prefersDark ? 'dark' : 'light');
  }

  function toggle(): void {
    applyTheme(mode.value === 'light' ? 'dark' : 'light');
  }

  return { mode, init, applyTheme, toggle };
});
