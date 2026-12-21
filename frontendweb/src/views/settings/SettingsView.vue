<script setup lang="ts">
import { reactive, ref } from 'vue';
import AppShell from '@/layouts/AppShell.vue';
import { ApiError } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { useThemeStore } from '@/stores/theme';
import { useToastStore } from '@/stores/toast';
import { formatRoleLabel } from '@/utils/format';

const auth = useAuthStore();
const theme = useThemeStore();
const toast = useToastStore();

const profileForm = reactive({
  name: auth.user?.name ?? '',
  email: auth.user?.email ?? '',
});
const profileSaving = ref(false);
const profileError = ref('');

const passwordForm = reactive({
  currentPassword: '',
  newPassword: '',
});
const passwordSaving = ref(false);
const passwordError = ref('');

async function saveProfile(): Promise<void> {
  profileSaving.value = true;
  profileError.value = '';
  try {
    await auth.updateProfile(profileForm.name, profileForm.email);
    toast.success('Profile updated.');
  } catch (err) {
    profileError.value = err instanceof ApiError ? err.firstError() : 'Could not update profile.';
  } finally {
    profileSaving.value = false;
  }
}

async function savePassword(): Promise<void> {
  passwordSaving.value = true;
  passwordError.value = '';
  try {
    await auth.updatePassword(passwordForm.currentPassword, passwordForm.newPassword);
    passwordForm.currentPassword = '';
    passwordForm.newPassword = '';
    toast.success('Password updated.');
  } catch (err) {
    passwordError.value = err instanceof ApiError ? err.firstError() : 'Could not update password.';
  } finally {
    passwordSaving.value = false;
  }
}
</script>

<template>
  <AppShell title="Profile & Security" subtitle="Update your account details, password, and display theme.">
    <div class="grid gap-6 lg:grid-cols-2">
      <section class="aw-sheet p-5 sm:p-6">
        <div class="flex items-center justify-between gap-3">
          <div>
            <h2 class="font-display text-base font-semibold">Profile details</h2>
            <p class="mt-0.5 text-sm" style="color: var(--ink-muted);">
              Account role: <strong>{{ formatRoleLabel(auth.user?.role) }}</strong>
            </p>
          </div>
        </div>

        <div
          v-if="profileError"
          role="alert"
          class="mt-4 rounded-lg border px-3.5 py-2.5 text-sm font-medium"
          style="background-color: var(--danger-soft); color: var(--danger-soft-ink); border-color: var(--danger);"
        >
          {{ profileError }}
        </div>

        <form class="mt-4 space-y-4" @submit.prevent="saveProfile">
          <div class="space-y-1.5">
            <label for="prof-name" class="block text-sm font-medium">Full name</label>
            <input id="prof-name" v-model="profileForm.name" type="text" class="aw-input" required />
          </div>
          <div class="space-y-1.5">
            <label for="prof-email" class="block text-sm font-medium">Email address</label>
            <input id="prof-email" v-model="profileForm.email" type="email" class="aw-input" required />
          </div>
          <button type="submit" class="aw-btn aw-btn-primary" :disabled="profileSaving">
            {{ profileSaving ? 'Saving...' : 'Save profile' }}
          </button>
        </form>
      </section>

      <section class="aw-sheet p-5 sm:p-6">
        <h2 class="font-display text-base font-semibold">Change password</h2>
        <p class="mt-0.5 text-sm" style="color: var(--ink-muted);">
          Use a strong password of at least 8 characters.
        </p>

        <div
          v-if="passwordError"
          role="alert"
          class="mt-4 rounded-lg border px-3.5 py-2.5 text-sm font-medium"
          style="background-color: var(--danger-soft); color: var(--danger-soft-ink); border-color: var(--danger);"
        >
          {{ passwordError }}
        </div>

        <form class="mt-4 space-y-4" @submit.prevent="savePassword">
          <div class="space-y-1.5">
            <label for="pw-cur" class="block text-sm font-medium">Current password</label>
            <input
              id="pw-cur"
              v-model="passwordForm.currentPassword"
              type="password"
              class="aw-input"
              autocomplete="current-password"
              required
            />
          </div>
          <div class="space-y-1.5">
            <label for="pw-new" class="block text-sm font-medium">New password</label>
            <input
              id="pw-new"
              v-model="passwordForm.newPassword"
              type="password"
              class="aw-input"
              autocomplete="new-password"
              minlength="8"
              required
            />
          </div>
          <button type="submit" class="aw-btn aw-btn-primary" :disabled="passwordSaving">
            {{ passwordSaving ? 'Updating...' : 'Update password' }}
          </button>
        </form>
      </section>

      <section class="aw-sheet p-5 sm:p-6 lg:col-span-2">
        <h2 class="font-display text-base font-semibold">Display theme</h2>
        <p class="mt-0.5 text-sm" style="color: var(--ink-muted);">
          Switch between warm paper light mode and charcoal dark mode.
        </p>
        <div class="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            class="aw-btn"
            :class="theme.mode === 'light' ? 'aw-btn-primary' : 'aw-btn-secondary'"
            :aria-pressed="theme.mode === 'light'"
            @click="theme.applyTheme('light')"
          >
            Light theme
          </button>
          <button
            type="button"
            class="aw-btn"
            :class="theme.mode === 'dark' ? 'aw-btn-primary' : 'aw-btn-secondary'"
            :aria-pressed="theme.mode === 'dark'"
            @click="theme.applyTheme('dark')"
          >
            Dark theme
          </button>
        </div>
      </section>
    </div>
  </AppShell>
</template>
