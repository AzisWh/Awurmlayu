import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([]);
  let counter = 0;

  function push(type: ToastItem['type'], message: string, durationMs = 4200): void {
    const id = ++counter;
    items.value.push({ id, type, message });
    window.setTimeout(() => dismiss(id), durationMs);
  }

  function dismiss(id: number): void {
    items.value = items.value.filter((item) => item.id !== id);
  }

  return {
    items,
    success: (msg: string) => push('success', msg),
    error: (msg: string) => push('error', msg, 5600),
    info: (msg: string) => push('info', msg),
    dismiss,
  };
});
