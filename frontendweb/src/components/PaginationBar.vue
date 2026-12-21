<script setup lang="ts">
import type { PaginationMeta } from '@/types/api';

defineProps<{
  meta: PaginationMeta;
}>();

const emit = defineEmits<{
  (e: 'change', page: number): void;
}>();
</script>

<template>
  <nav
    v-if="meta.last_page > 1"
    aria-label="Pagination"
    class="flex flex-wrap items-center justify-between gap-3 pt-2"
  >
    <p class="text-sm tabular-nums" style="color: var(--ink-muted);">
      Page {{ meta.current_page }} of {{ meta.last_page }} ({{ meta.total }} total)
    </p>
    <div class="flex items-center gap-2">
      <button
        type="button"
        class="aw-btn aw-btn-secondary aw-btn-sm"
        :disabled="meta.current_page <= 1"
        @click="emit('change', meta.current_page - 1)"
      >
        Previous
      </button>
      <button
        type="button"
        class="aw-btn aw-btn-secondary aw-btn-sm"
        :disabled="meta.current_page >= meta.last_page"
        @click="emit('change', meta.current_page + 1)"
      >
        Next
      </button>
    </div>
  </nav>
</template>
