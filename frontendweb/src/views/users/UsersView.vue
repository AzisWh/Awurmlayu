<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import AppShell from '@/layouts/AppShell.vue';
import AppModal from '@/components/AppModal.vue';
import PaginationBar from '@/components/PaginationBar.vue';
import StateBox from '@/components/StateBox.vue';
import { apiRequest, ApiError } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { useToastStore } from '@/stores/toast';
import type { ApiResponse, PaginatedResponse, PaginationMeta, UserDto } from '@/types/api';
import { formatDate, formatRoleLabel } from '@/utils/format';

const auth = useAuthStore();
const toast = useToastStore();

const items = ref<UserDto[]>([]);
const meta = ref<PaginationMeta>({ current_page: 1, per_page: 15, total: 0, last_page: 1 });
const loading = ref(true);
const error = ref('');

const filters = reactive({
  search: '',
  role: '',
  page: 1,
});

const assignableRoles = computed<('owner' | 'admin' | 'member')[]>(() =>
  auth.user?.is_super_admin || auth.user?.role === 'owner'
    ? ['owner', 'admin', 'member']
    : ['admin', 'member'],
);

const createOpen = ref(false);
const saving = ref(false);
const formError = ref('');
const createForm = reactive<{
  name: string;
  email: string;
  password: string;
  role: 'owner' | 'admin' | 'member';
}>({
  name: '',
  email: '',
  password: '',
  role: 'member',
});

async function load(page = filters.page): Promise<void> {
  filters.page = page;
  loading.value = true;
  error.value = '';
  try {
    const res = await apiRequest<PaginatedResponse<UserDto>>('/api/v1/users', {
      query: {
        search: filters.search,
        role: filters.role,
        page: filters.page,
      },
    });
    items.value = res.data;
    meta.value = res.meta;
  } catch (err) {
    error.value = err instanceof ApiError ? err.firstError() : 'Could not load users.';
  } finally {
    loading.value = false;
  }
}

function canEditRole(target: UserDto): boolean {
  if (target.is_super_admin) return false;
  if (target.role === 'owner' && !(auth.user?.is_super_admin || auth.user?.role === 'owner')) {
    return false;
  }
  return true;
}

function openCreate(): void {
  createForm.name = '';
  createForm.email = '';
  createForm.password = '';
  createForm.role = 'member';
  formError.value = '';
  createOpen.value = true;
}

async function submitCreate(): Promise<void> {
  saving.value = true;
  formError.value = '';
  try {
    await apiRequest<ApiResponse<UserDto>>('/api/v1/users', {
      method: 'POST',
      body: { ...createForm },
    });
    createOpen.value = false;
    toast.success('User created.');
    await load(1);
  } catch (err) {
    formError.value = err instanceof ApiError ? err.firstError() : 'Could not create user.';
  } finally {
    saving.value = false;
  }
}

async function updateRole(userId: number, role: string): Promise<void> {
  try {
    await apiRequest(`/api/v1/users/${userId}/role`, {
      method: 'PATCH',
      body: { role },
    });
    toast.success('Account role updated.');
    await load();
  } catch (err) {
    toast.error(err instanceof ApiError ? err.firstError() : 'Could not update role.');
    await load();
  }
}

onMounted(() => void load(1));
</script>

<template>
  <AppShell title="Users & Roles" subtitle="Manage Owner, Admin, and Member accounts.">
    <template #header-actions>
      <button type="button" class="aw-btn aw-btn-primary aw-btn-sm" @click="openCreate">
        Create user
      </button>
    </template>

    <form
      class="aw-sheet grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_200px_auto]"
      @submit.prevent="load(1)"
    >
      <div class="space-y-1">
        <label for="users-search" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Search user
        </label>
        <input
          id="users-search"
          v-model="filters.search"
          type="search"
          class="aw-input"
          placeholder="Search by name or email"
        />
      </div>
      <div class="space-y-1">
        <label for="users-role" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Account role
        </label>
        <select id="users-role" v-model="filters.role" class="aw-select">
          <option value="">All roles</option>
          <option value="owner">Owner</option>
          <option value="admin">Admin</option>
          <option value="member">Member</option>
        </select>
      </div>
      <div class="flex items-end">
        <button type="submit" class="aw-btn aw-btn-secondary w-full lg:w-auto">
          Apply filters
        </button>
      </div>
    </form>

    <section class="aw-sheet overflow-hidden" aria-label="Users directory">
      <StateBox v-if="loading" kind="loading" title="Loading users" description="Fetching registered accounts and roles." />
      <StateBox
        v-else-if="error"
        kind="error"
        title="Could not load users"
        :description="error"
        action-label="Retry"
        @action="load(filters.page)"
      />
      <StateBox
        v-else-if="items.length === 0"
        kind="empty"
        title="No users match these filters"
        description="Clear filters or create a new user account."
      />
      <div v-else class="w-full overflow-x-auto">
        <table class="w-full min-w-[740px] text-left text-sm">
          <thead>
            <tr
              class="border-b text-xs font-semibold"
              style="border-color: var(--border); background-color: var(--surface-muted); color: var(--ink-muted);"
            >
              <th class="px-5 py-3">User</th>
              <th class="px-4 py-3">Account role</th>
              <th class="px-4 py-3">Communities</th>
              <th class="px-5 py-3">Created</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="u in items"
              :key="u.id"
              class="border-b last:border-0"
              style="border-color: var(--border);"
            >
              <td class="px-5 py-3.5">
                <p class="font-semibold">{{ u.name }}</p>
                <p class="text-xs" style="color: var(--ink-muted);">{{ u.email }}</p>
              </td>
              <td class="px-4 py-3.5">
                <select
                  v-if="canEditRole(u)"
                  :aria-label="`Change account role for ${u.name}`"
                  class="aw-select max-w-[150px]"
                  :value="u.role"
                  @change="updateRole(u.id, ($event.target as HTMLSelectElement).value)"
                >
                  <option v-for="r in assignableRoles" :key="r" :value="r">
                    {{ formatRoleLabel(r) }}
                  </option>
                </select>
                <span v-else class="aw-badge aw-badge-accent">{{ formatRoleLabel(u.role) }}</span>
              </td>
              <td class="px-4 py-3.5">
                <span v-if="u.community_memberships.length === 0" class="text-xs" style="color: var(--ink-muted);">
                  None assigned
                </span>
                <div v-else class="flex flex-wrap gap-1.5">
                  <span
                    v-for="m in u.community_memberships"
                    :key="m.id"
                    class="aw-badge aw-badge-neutral"
                  >
                    {{ m.community_name }} ({{ formatRoleLabel(m.role) }})
                  </span>
                </div>
              </td>
              <td class="px-5 py-3.5 tabular-nums" style="color: var(--ink-muted);">
                {{ formatDate(u.created_at) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <PaginationBar :meta="meta" @change="load" />

    <AppModal
      :open="createOpen"
      title="Create user account"
      description="New users can be added to any community roster right after creation."
      max-width-class="max-w-lg"
      :busy="saving"
      @close="createOpen = false"
    >
      <div
        v-if="formError"
        role="alert"
        class="mb-4 rounded-lg border px-3.5 py-2.5 text-sm font-medium"
        style="background-color: var(--danger-soft); color: var(--danger-soft-ink); border-color: var(--danger);"
      >
        {{ formError }}
      </div>
      <form class="space-y-4" @submit.prevent="submitCreate">
        <div class="space-y-1.5">
          <label for="u-name" class="block text-sm font-medium">Full name</label>
          <input id="u-name" v-model="createForm.name" type="text" class="aw-input" placeholder="Your Name" required />
        </div>
        <div class="space-y-1.5">
          <label for="u-email" class="block text-sm font-medium">Email address</label>
          <input id="u-email" v-model="createForm.email" type="email" class="aw-input" placeholder="email@example.com" required />
        </div>
        <div class="space-y-1.5">
          <label for="u-password" class="block text-sm font-medium">Initial password</label>
          <input id="u-password" v-model="createForm.password" type="password" class="aw-input" minlength="8" placeholder="At least 8 characters" required />
        </div>
        <div class="space-y-1.5">
          <label for="u-role" class="block text-sm font-medium">Account role</label>
          <select id="u-role" v-model="createForm.role" class="aw-select">
            <option v-for="r in assignableRoles" :key="r" :value="r">
              {{ formatRoleLabel(r) }}
            </option>
          </select>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="aw-btn aw-btn-secondary" :disabled="saving" @click="createOpen = false">
            Cancel
          </button>
          <button type="submit" class="aw-btn aw-btn-primary" :disabled="saving">
            {{ saving ? 'Creating...' : 'Create user' }}
          </button>
        </div>
      </form>
    </AppModal>
  </AppShell>
</template>
