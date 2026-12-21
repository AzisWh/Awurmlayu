<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { useThemeStore } from '@/stores/theme';
import { useToastStore } from '@/stores/toast';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const theme = useThemeStore();
const toast = useToastStore();

const MEMBER_MOBILE_ONLY_MESSAGE =
  'This web dashboard is for Community Owners and Admins only. Please sign in using the Awurawurun mobile app.';

const email = ref('');
const password = ref('');
const errorMessage = ref(
  route.query.reason === 'member_mobile_only' ? MEMBER_MOBILE_ONLY_MESSAGE : '',
);
const submitting = ref(false);

async function submit(): Promise<void> {
  errorMessage.value = '';
  submitting.value = true;
  try {
    const user = await auth.login(email.value, password.value);
    if (!user.can_access_dashboard) {
      await auth.logout();
      errorMessage.value = MEMBER_MOBILE_ONLY_MESSAGE;
      return;
    }
    toast.success(`Signed in as ${user.name}.`);
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : null;
    await router.push(redirect && redirect.startsWith('/') ? redirect : '/dashboard');
  } catch (err) {
    errorMessage.value = err instanceof ApiError ? err.firstError() : 'Sign in failed. Please try again.';
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div class="flex min-h-dvh flex-col" style="background-color: var(--bg); color: var(--ink);">
    <header
      class="flex items-center justify-between border-b px-4 py-3 sm:px-8"
      style="border-color: var(--border); background-color: var(--surface);"
    >
      <div class="flex items-center gap-2.5">
        <span
          class="font-display flex size-8 items-center justify-center rounded-md text-xs font-bold"
          style="background-color: var(--accent); color: var(--accent-fg);"
          aria-hidden="true"
        >
          AW
        </span>
        <span class="font-display text-base font-bold">Awurawurun</span>
      </div>
      <button
        type="button"
        class="aw-btn aw-btn-secondary aw-btn-sm"
        @click="theme.toggle()"
      >
        {{ theme.mode === 'light' ? 'Dark theme' : 'Light theme' }}
      </button>
    </header>

    <main class="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-8 sm:px-8">
      <div class="grid w-full gap-8 lg:grid-cols-[1fr_420px] lg:items-center">
        <section class="space-y-4">
          <p class="text-sm font-semibold" style="color: var(--accent-soft-ink);">
            Running club operations
          </p>
          <h1 class="font-display text-3xl font-bold leading-tight sm:text-4xl">
            Manage communities, weekly runs, and race events in one desk.
          </h1>
          <p class="max-w-lg text-base" style="color: var(--ink-muted);">
            Sign in with an Owner or Admin account to coordinate schedules, recurring rules,
            community rosters, and event drafts backed by the .NET 10 API.
          </p>
          <div
            class="mt-6 max-w-lg rounded-lg border p-4 text-sm"
            style="background-color: var(--surface); border-color: var(--border);"
          >
            <p class="font-semibold">Local seeded accounts</p>
            <ul class="mt-2 space-y-1 text-xs sm:text-sm" style="color: var(--ink-muted);">
              <li>Owner: <code>owner@awurawurun.test</code> / <code>OwnerPassword123!</code></li>
              <li>Admin: <code>admin@awurawurun.test</code> / <code>AdminPassword123!</code></li>
            </ul>
            <p class="mt-2.5 text-xs" style="color: var(--ink-muted);">
              Member accounts sign in through the Awurawurun mobile app.
            </p>
          </div>
        </section>

        <section class="aw-sheet p-6 sm:p-7">
          <h2 class="font-display text-xl font-semibold">Sign in</h2>
          <p class="mt-1 text-sm" style="color: var(--ink-muted);">
            Enter your account email and password.
          </p>

          <div
            v-if="errorMessage"
            role="alert"
            class="mt-4 rounded-lg border px-3.5 py-2.5 text-sm font-medium"
            style="background-color: var(--danger-soft); color: var(--danger-soft-ink); border-color: var(--danger);"
          >
            {{ errorMessage }}
          </div>

          <form class="mt-5 space-y-4" @submit.prevent="submit">
            <div class="space-y-1.5">
              <label for="login-email" class="block text-sm font-medium">Email address</label>
              <input
                id="login-email"
                v-model="email"
                type="email"
                class="aw-input"
                autocomplete="email"
                placeholder="email@example.com"
                required
              />
            </div>

            <div class="space-y-1.5">
              <label for="login-password" class="block text-sm font-medium">Password</label>
              <input
                id="login-password"
                v-model="password"
                type="password"
                class="aw-input"
                autocomplete="current-password"
                placeholder="Enter your password"
                required
              />
            </div>

            <button
              type="submit"
              class="aw-btn aw-btn-primary mt-2 w-full"
              :disabled="submitting"
            >
              {{ submitting ? 'Signing in...' : 'Sign in to dashboard' }}
            </button>
          </form>

          <p class="mt-5 text-center text-sm" style="color: var(--ink-muted);">
            Need an account?
            <RouterLink
              to="/register"
              class="font-semibold underline underline-offset-4"
              style="color: var(--ink);"
            >
              Create one
            </RouterLink>
          </p>
        </section>
      </div>
    </main>
  </div>
</template>
