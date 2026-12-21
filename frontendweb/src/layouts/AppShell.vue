<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useThemeStore } from '@/stores/theme';
import { useToastStore } from '@/stores/toast';
import { formatRoleLabel, getInitials } from '@/utils/format';

defineProps<{
  title: string;
  subtitle?: string;
}>();

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const theme = useThemeStore();
const toast = useToastStore();

const collapsed = ref(localStorage.getItem('awurun_sidebar_collapsed') === 'true');
const mobileOpen = ref(false);
const mobileMenuTrigger = ref<HTMLButtonElement | null>(null);

interface NavGroup {
  label: string;
  items: { label: string; short: string; to: string; matchPrefix: string }[];
}

const navGroups: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { label: 'Dashboard', short: 'DB', to: '/dashboard', matchPrefix: '/dashboard' },
      { label: 'Communities', short: 'CM', to: '/communities', matchPrefix: '/communities' },
      { label: 'Running Schedules', short: 'RS', to: '/schedules', matchPrefix: '/schedules' },
      { label: 'Recurring Rules', short: 'RR', to: '/recurring-schedules', matchPrefix: '/recurring-schedules' },
      { label: 'Events', short: 'EV', to: '/events', matchPrefix: '/events' },
    ],
  },
  {
    label: 'Access',
    items: [
      { label: 'Users & Roles', short: 'UR', to: '/users', matchPrefix: '/users' },
      { label: 'Profile & Security', short: 'PS', to: '/settings', matchPrefix: '/settings' },
    ],
  },
];

const userInitials = computed(() => getInitials(auth.user?.name));
const roleLabel = computed(() => formatRoleLabel(auth.user?.role));

function isActive(prefix: string): boolean {
  return route.path === prefix || route.path.startsWith(`${prefix}/`);
}

function toggleCollapse(): void {
  collapsed.value = !collapsed.value;
  localStorage.setItem('awurun_sidebar_collapsed', String(collapsed.value));
}

function closeMobileMenu(restoreFocus = false): void {
  mobileOpen.value = false;
  if (restoreFocus) {
    void nextTick(() => mobileMenuTrigger.value?.focus());
  }
}

function handleEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape' && mobileOpen.value) {
    closeMobileMenu(true);
  }
}

async function handleSignOut(): Promise<void> {
  closeMobileMenu(false);
  await auth.logout();
  toast.info('Signed out.');
  await router.push({ name: 'login' });
}

onMounted(() => window.addEventListener('keydown', handleEscape));
onBeforeUnmount(() => window.removeEventListener('keydown', handleEscape));
</script>

<template>
  <div class="flex min-h-dvh w-full" style="background-color: var(--bg); color: var(--ink);">
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:px-4 focus:py-2 focus:font-semibold"
      style="background-color: var(--accent); color: var(--accent-fg);"
    >
      Skip to content
    </a>

    <!-- Desktop collapsible left sidebar (Rhombus-inspired rail) -->
    <aside
      aria-label="Primary navigation"
      class="sticky top-0 hidden h-dvh shrink-0 flex-col border-r lg:flex"
      :class="collapsed ? 'w-[76px]' : 'w-[252px]'"
      style="background-color: var(--surface); border-color: var(--border); transition: width 140ms ease;"
    >
      <div
        class="flex h-16 items-center border-b px-3"
        :class="collapsed ? 'justify-center' : 'justify-between gap-2 px-4'"
        style="border-color: var(--border);"
      >
        <RouterLink
          v-if="!collapsed"
          to="/dashboard"
          class="font-display flex min-w-0 items-center gap-2 font-bold tracking-tight"
        >
          <span
            class="flex size-8 shrink-0 items-center justify-center rounded-md text-xs font-bold"
            style="background-color: var(--accent); color: var(--accent-fg);"
            aria-hidden="true"
          >
            AW
          </span>
          <span class="truncate text-base">Awurawurun</span>
        </RouterLink>
        <button
          type="button"
          class="aw-btn aw-btn-ghost shrink-0"
          style="min-width: 44px; padding: 0;"
          :aria-expanded="!collapsed"
          :aria-label="collapsed ? 'Expand sidebar' : 'Collapse sidebar'"
          @click="toggleCollapse"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              v-if="collapsed"
              d="M6 3.5L10.5 8L6 12.5"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
            <path
              v-else
              d="M10 3.5L5.5 8L10 12.5"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>

      <nav class="flex-1 space-y-5 overflow-y-auto px-2.5 py-4" aria-label="Workspace">
        <div v-for="group in navGroups" :key="group.label" class="space-y-1">
          <p
            v-if="!collapsed"
            class="px-3 pb-1 text-xs font-semibold"
            style="color: var(--ink-muted);"
          >
            {{ group.label }}
          </p>
          <RouterLink
            v-for="item in group.items"
            :key="item.to"
            :to="item.to"
            :title="collapsed ? item.label : undefined"
            :aria-label="collapsed ? item.label : undefined"
            :aria-current="isActive(item.matchPrefix) ? 'page' : undefined"
            class="relative flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium transition-colors"
            :class="collapsed ? 'justify-center px-0' : 'gap-2.5'"
            :style="
              isActive(item.matchPrefix)
                ? {
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent-soft-ink)',
                    fontWeight: '600',
                  }
                : { color: 'var(--ink)' }
            "
          >
            <span
              v-if="isActive(item.matchPrefix)"
              class="absolute top-2 bottom-2 left-0 w-[3px] rounded-r"
              style="background-color: var(--accent);"
              aria-hidden="true"
            />
            <span
              v-if="collapsed"
              class="font-display text-xs font-bold"
              aria-hidden="true"
            >
              {{ item.short }}
            </span>
            <span v-else class="truncate">{{ item.label }}</span>
          </RouterLink>
        </div>
      </nav>

      <div class="border-t p-3" style="border-color: var(--border);">
        <div class="flex items-center gap-2.5" :class="collapsed ? 'justify-center' : ''">
          <span
            class="flex size-9 shrink-0 items-center justify-center rounded-md text-xs font-bold"
            style="background-color: var(--surface-muted); color: var(--ink);"
            aria-hidden="true"
          >
            {{ userInitials }}
          </span>
          <div v-if="!collapsed" class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold leading-tight">
              {{ auth.user?.name }}
            </p>
            <p class="truncate text-xs" style="color: var(--ink-muted);">
              {{ roleLabel }}
            </p>
          </div>
        </div>
        <button
          type="button"
          class="aw-btn aw-btn-secondary aw-btn-sm mt-2.5 w-full"
          :aria-label="collapsed ? 'Sign out' : undefined"
          @click="handleSignOut"
        >
          <span v-if="collapsed">Out</span>
          <span v-else>Sign out</span>
        </button>
      </div>
    </aside>

    <!-- Mobile navigation sheet (R-03, R-26, R-32) -->
    <Teleport to="body">
      <div
        v-if="mobileOpen"
        class="fixed inset-0 z-50 flex lg:hidden"
        style="background-color: rgba(19, 18, 16, 0.56);"
        @click.self="closeMobileMenu(true)"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          class="flex h-full w-[min(290px,84vw)] flex-col border-r"
          style="background-color: var(--surface); border-color: var(--border);"
        >
          <div
            class="flex h-16 items-center justify-between border-b px-4"
            style="border-color: var(--border);"
          >
            <span class="font-display text-base font-bold">Awurawurun</span>
            <button
              type="button"
              class="aw-btn aw-btn-ghost"
              style="min-width: 44px; padding: 0;"
              aria-label="Close navigation menu"
              @click="closeMobileMenu(true)"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M4.5 4.5L13.5 13.5M13.5 4.5L4.5 13.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
              </svg>
            </button>
          </div>

          <nav class="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Mobile workspace">
            <div v-for="group in navGroups" :key="group.label" class="space-y-1">
              <p class="px-3 pb-1 text-xs font-semibold" style="color: var(--ink-muted);">
                {{ group.label }}
              </p>
              <RouterLink
                v-for="item in group.items"
                :key="item.to"
                :to="item.to"
                :aria-current="isActive(item.matchPrefix) ? 'page' : undefined"
                class="relative flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium"
                :style="
                  isActive(item.matchPrefix)
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        color: 'var(--accent-soft-ink)',
                        fontWeight: '600',
                      }
                    : { color: 'var(--ink)' }
                "
                @click="closeMobileMenu(false)"
              >
                <span
                  v-if="isActive(item.matchPrefix)"
                  class="absolute top-2 bottom-2 left-0 w-[3px] rounded-r"
                  style="background-color: var(--accent);"
                  aria-hidden="true"
                />
                {{ item.label }}
              </RouterLink>
            </div>
          </nav>

          <div class="border-t p-4" style="border-color: var(--border);">
            <p class="truncate text-sm font-semibold">{{ auth.user?.name }}</p>
            <p class="truncate text-xs" style="color: var(--ink-muted);">
              {{ auth.user?.email }} ({{ roleLabel }})
            </p>
            <button
              type="button"
              class="aw-btn aw-btn-secondary aw-btn-sm mt-3 w-full"
              @click="handleSignOut"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Main workspace column (w-full min-w-0 prevents flex table overflow clipping!) -->
    <div class="flex min-w-0 flex-1 flex-col">
      <header
        class="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b px-4 py-2 sm:px-6"
        style="background-color: var(--surface); border-color: var(--border);"
      >
        <div class="flex min-w-0 items-center gap-3">
          <button
            ref="mobileMenuTrigger"
            type="button"
            class="aw-btn aw-btn-secondary aw-btn-sm lg:hidden"
            :aria-expanded="mobileOpen"
            aria-label="Open navigation menu"
            @click="mobileOpen = true"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M2 4H14M2 8H14M2 12H14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
            <span>Menu</span>
          </button>
          <div class="min-w-0">
            <h1 class="font-display truncate text-lg font-semibold leading-tight sm:text-xl">
              {{ title }}
            </h1>
            <p v-if="subtitle" class="truncate text-xs sm:text-sm" style="color: var(--ink-muted);">
              {{ subtitle }}
            </p>
          </div>
        </div>

        <div class="flex shrink-0 items-center gap-2">
          <slot name="header-actions" />
          <button
            type="button"
            class="aw-btn aw-btn-secondary aw-btn-sm"
            :aria-label="theme.mode === 'light' ? 'Switch to dark theme' : 'Switch to light theme'"
            @click="theme.toggle()"
          >
            <span v-if="theme.mode === 'light'">Dark</span>
            <span v-else>Light</span>
          </button>
        </div>
      </header>

      <main
        id="main-content"
        class="mx-auto w-full min-w-0 max-w-7xl flex-1 space-y-6 px-4 py-5 sm:px-6 sm:py-7"
      >
        <slot />
      </main>
    </div>
  </div>
</template>
