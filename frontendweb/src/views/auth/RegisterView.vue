<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { ApiError } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { useThemeStore } from '@/stores/theme';
import { useToastStore } from '@/stores/toast';

const router = useRouter();
const auth = useAuthStore();
const theme = useThemeStore();
const toast = useToastStore();

const name = ref('');
const email = ref('');
const password = ref('');
const role = ref<'owner' | 'admin'>('owner');
const errorMessage = ref('');
const submitting = ref(false);

async function submit(): Promise<void> {
  errorMessage.value = '';
  submitting.value = true;
  try {
    const user = await auth.register({
      name: name.value,
      email: email.value,
      password: password.value,
      role: role.value,
    });
    if (!user.can_access_dashboard) {
      await auth.logout();
      errorMessage.value =
        'This web dashboard is for Community Owners and Admins only. Please use the Awurawurun mobile app.';
      return;
    }
    toast.success(`Account created for ${user.name}.`);
    await router.push('/dashboard');
  } catch (err) {
    errorMessage.value = err instanceof ApiError ? err.firstError() : 'Registration failed. Please try again.';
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
      <RouterLink to="/login" class="flex items-center gap-2.5">
        <span
          class="font-display flex size-8 items-center justify-center rounded-md text-xs font-bold"
          style="background-color: var(--accent); color: var(--accent-fg);"
          aria-hidden="true"
        >
          AW
        </span>
        <span class="font-display text-base font-bold">Awurawurun</span>
      </RouterLink>
      <button
        type="button"
        class="aw-btn aw-btn-secondary aw-btn-sm"
        @click="theme.toggle()"
      >
        {{ theme.mode === 'light' ? 'Dark theme' : 'Light theme' }}
      </button>
    </header>

    <main class="mx-auto flex w-full max-w-md flex-1 items-center px-4 py-8">
      <section class="aw-sheet w-full p-6 sm:p-7">
        <h1 class="font-display text-2xl font-semibold">Create account</h1>
        <p class="mt-1 text-sm" style="color: var(--ink-muted);">
          Choose your account role for Awurawurun.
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
            <label for="reg-name" class="block text-sm font-medium">Full name</label>
            <input
              id="reg-name"
              v-model="name"
              type="text"
              class="aw-input"
              autocomplete="name"
              placeholder="Your Name"
              required
            />
          </div>

          <div class="space-y-1.5">
            <label for="reg-email" class="block text-sm font-medium">Email address</label>
            <input
              id="reg-email"
              v-model="email"
              type="email"
              class="aw-input"
              autocomplete="email"
              placeholder="email@example.com"
              required
            />
          </div>

          <div class="space-y-1.5">
            <label for="reg-password" class="block text-sm font-medium">Password</label>
            <input
              id="reg-password"
              v-model="password"
              type="password"
              class="aw-input"
              autocomplete="new-password"
              minlength="8"
              placeholder="At least 8 characters"
              required
            />
          </div>

          <div class="space-y-1.5">
            <label for="reg-role" class="block text-sm font-medium">Account role</label>
            <select id="reg-role" v-model="role" class="aw-select">
              <option value="owner">Owner (create and manage communities)</option>
              <option value="admin">Admin (manage assigned communities)</option>
            </select>
            <p class="text-xs" style="color: var(--ink-muted);">
              Runners and community members create their account in the Awurawurun mobile app.
            </p>
          </div>

          <button type="submit" class="aw-btn aw-btn-primary w-full" :disabled="submitting">
            {{ submitting ? 'Creating account...' : 'Create account' }}
          </button>
        </form>

        <p class="mt-5 text-center text-sm" style="color: var(--ink-muted);">
          Already have an account?
          <RouterLink
            to="/login"
            class="font-semibold underline underline-offset-4"
            style="color: var(--ink);"
          >
            Sign in
          </RouterLink>
        </p>
      </section>
    </main>
  </div>
</template>
