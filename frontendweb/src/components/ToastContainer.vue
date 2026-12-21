<script setup lang="ts">
import { useToastStore } from '@/stores/toast';

const toast = useToastStore();
</script>

<template>
  <div
    class="pointer-events-none fixed right-4 bottom-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
    aria-live="polite"
    role="region"
    aria-label="Notifications"
  >
    <div
      v-for="item in toast.items"
      :key="item.id"
      role="status"
      class="pointer-events-auto flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-medium"
      :style="{
        backgroundColor:
          item.type === 'error'
            ? 'var(--danger-soft)'
            : item.type === 'success'
              ? 'var(--success-soft)'
              : 'var(--surface)',
        color:
          item.type === 'error'
            ? 'var(--danger-soft-ink)'
            : item.type === 'success'
              ? 'var(--success-soft-ink)'
              : 'var(--ink)',
        borderColor: 'var(--border)',
        boxShadow: 'var(--shadow-popover)',
      }"
    >
      <span class="min-w-0 break-words">{{ item.message }}</span>
      <button
        type="button"
        class="shrink-0 rounded px-2 py-0.5 text-xs font-semibold underline-offset-2 hover:underline"
        aria-label="Dismiss notification"
        @click="toast.dismiss(item.id)"
      >
        Dismiss
      </button>
    </div>
  </div>
</template>
