<script setup lang="ts">
defineProps<{
  kind: 'loading' | 'empty' | 'error';
  title: string;
  description?: string;
  actionLabel?: string;
}>();

const emit = defineEmits<{
  (e: 'action'): void;
}>();
</script>

<template>
  <div
    class="flex flex-col items-center justify-center px-6 py-12 text-center"
    :role="kind === 'error' ? 'alert' : 'status'"
  >
    <p
      class="font-display text-base font-semibold"
      :style="kind === 'error' ? 'color: var(--danger-soft-ink);' : 'color: var(--ink);'"
    >
      {{ title }}
    </p>
    <p
      v-if="description"
      class="mt-1.5 max-w-md text-sm"
      style="color: var(--ink-muted);"
    >
      {{ description }}
    </p>
    <button
      v-if="actionLabel"
      type="button"
      class="aw-btn mt-4"
      :class="kind === 'error' ? 'aw-btn-secondary' : 'aw-btn-primary'"
      @click="emit('action')"
    >
      {{ actionLabel }}
    </button>
  </div>
</template>
