<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch, ref, nextTick } from 'vue';

const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    description?: string;
    maxWidthClass?: string;
    busy?: boolean;
  }>(),
  {
    description: '',
    maxWidthClass: 'max-w-2xl',
    busy: false,
  },
);

const emit = defineEmits<{
  (e: 'close'): void;
}>();

const dialogRef = ref<HTMLElement | null>(null);
const titleId = `modal-title-${Math.random().toString(36).slice(2, 9)}`;
let previouslyFocused: HTMLElement | null = null;

function handleClose(): void {
  if (props.busy) return;
  emit('close');
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open) {
    event.preventDefault();
    handleClose();
  }
}

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      previouslyFocused = document.activeElement as HTMLElement | null;
      await nextTick();
      const firstInput = dialogRef.value?.querySelector<HTMLElement>(
        'input, select, textarea, button:not([data-modal-close])',
      );
      (firstInput ?? dialogRef.value)?.focus();
    } else if (previouslyFocused) {
      previouslyFocused.focus();
      previouslyFocused = null;
    }
  },
);

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      style="background-color: rgba(19, 18, 16, 0.56);"
      @click.self="handleClose"
    >
      <div
        ref="dialogRef"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        tabindex="-1"
        class="aw-sheet flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden"
        :class="maxWidthClass"
        style="box-shadow: var(--shadow-modal);"
      >
        <div
          class="flex items-start justify-between gap-4 border-b px-5 py-4 sm:px-6"
          style="border-color: var(--border);"
        >
          <div class="min-w-0">
            <h2 :id="titleId" class="font-display text-lg font-semibold leading-snug">
              {{ title }}
            </h2>
            <p v-if="description" class="mt-1 text-sm" style="color: var(--ink-muted);">
              {{ description }}
            </p>
          </div>
          <button
            type="button"
            data-modal-close
            class="aw-btn aw-btn-ghost shrink-0"
            style="min-width: 44px; padding: 0;"
            :disabled="busy"
            aria-label="Close dialog"
            @click="handleClose"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M4.5 4.5L13.5 13.5M13.5 4.5L4.5 13.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
          </button>
        </div>
        <div class="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
          <slot />
        </div>
      </div>
    </div>
  </Teleport>
</template>
