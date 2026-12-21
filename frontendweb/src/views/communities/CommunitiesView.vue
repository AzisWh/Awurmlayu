<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import AppShell from '@/layouts/AppShell.vue';
import AppModal from '@/components/AppModal.vue';
import PaginationBar from '@/components/PaginationBar.vue';
import StateBox from '@/components/StateBox.vue';
import { apiRequest, ApiError } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { useToastStore } from '@/stores/toast';
import type { ApiResponse, CommunityDto, PaginatedResponse, PaginationMeta } from '@/types/api';
import { formatRoleLabel } from '@/utils/format';

const auth = useAuthStore();
const toast = useToastStore();

const items = ref<CommunityDto[]>([]);
const meta = ref<PaginationMeta>({ current_page: 1, per_page: 15, total: 0, last_page: 1 });
const loading = ref(true);
const error = ref('');

const filters = reactive({
  search: '',
  status: '',
  page: 1,
});

const createOpen = ref(false);
const saving = ref(false);
const formError = ref('');
const createForm = reactive({
  name: '',
  description: '',
});

async function load(page = filters.page): Promise<void> {
  filters.page = page;
  loading.value = true;
  error.value = '';
  try {
    const res = await apiRequest<PaginatedResponse<CommunityDto>>('/api/v1/communities', {
      query: {
        scope: 'admin',
        search: filters.search,
        status: filters.status,
        page: filters.page,
      },
    });
    items.value = res.data;
    meta.value = res.meta;
  } catch (err) {
    error.value = err instanceof ApiError ? err.firstError() : 'Could not load communities.';
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  createForm.name = '';
  createForm.description = '';
  formError.value = '';
  createOpen.value = true;
}

async function submitCreate(): Promise<void> {
  saving.value = true;
  formError.value = '';
  try {
    await apiRequest<ApiResponse<CommunityDto>>('/api/v1/communities', {
      method: 'POST',
      body: {
        name: createForm.name,
        description: createForm.description || null,
      },
    });
    await auth.refreshProfile();
    createOpen.value = false;
    toast.success('Community created.');
    await load(1);
  } catch (err) {
    formError.value = err instanceof ApiError ? err.firstError() : 'Failed to create community.';
  } finally {
    saving.value = false;
  }
}

onMounted(() => void load(1));
</script>

<template>
  <AppShell title="Communities" subtitle="Manage running clubs, status, and member rosters.">
    <template #header-actions>
      <button
        v-if="auth.isOwnerOrSuperAdmin"
        type="button"
        class="aw-btn aw-btn-primary aw-btn-sm"
        @click="openCreate"
      >
        Create community
      </button>
    </template>

    <form
      class="aw-sheet grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_200px_auto]"
      @submit.prevent="load(1)"
    >
      <div class="space-y-1">
        <label for="comm-search" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Search community
        </label>
        <input
          id="comm-search"
          v-model="filters.search"
          type="search"
          class="aw-input"
          placeholder="Search by community name"
        />
      </div>
      <div class="space-y-1">
        <label for="comm-status" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Status
        </label>
        <select id="comm-status" v-model="filters.status" class="aw-select">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      </div>
      <div class="flex items-end">
        <button type="submit" class="aw-btn aw-btn-secondary w-full lg:w-auto">
          Apply filters
        </button>
      </div>
    </form>

    <section class="aw-sheet overflow-hidden" aria-label="Communities list">
      <StateBox
        v-if="loading"
        kind="loading"
        title="Loading communities"
        description="Fetching your managed communities."
      />
      <StateBox
        v-else-if="error"
        kind="error"
        title="Could not load communities"
        :description="error"
        action-label="Retry"
        @action="load(filters.page)"
      />
      <StateBox
        v-else-if="items.length === 0"
        kind="empty"
        title="No communities found"
        :description="
          filters.search || filters.status
            ? 'Clear or adjust your filters to view more communities.'
            : auth.isOwnerOrSuperAdmin
              ? 'Create your first community to manage members, schedules, and events.'
              : 'No communities are currently assigned to your account.'
        "
        :action-label="auth.isOwnerOrSuperAdmin && !filters.search && !filters.status ? 'Create community' : undefined"
        @action="openCreate"
      />
      <div v-else class="w-full overflow-x-auto">
        <table class="w-full min-w-[740px] text-left text-sm">
          <thead>
            <tr
              class="border-b text-xs font-semibold"
              style="border-color: var(--border); background-color: var(--surface-muted); color: var(--ink-muted);"
            >
              <th class="px-5 py-3">Community</th>
              <th class="px-4 py-3">Your role</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-4 py-3 text-right">Members</th>
              <th class="px-4 py-3">Schedules &amp; events</th>
              <th class="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="community in items"
              :key="community.id"
              class="border-b last:border-0"
              style="border-color: var(--border);"
            >
              <td class="px-5 py-3.5">
                <RouterLink
                  :to="`/communities/${community.id}`"
                  class="font-semibold hover:underline underline-offset-4"
                >
                  {{ community.name }}
                </RouterLink>
                <p
                  v-if="community.description"
                  class="mt-0.5 max-w-md truncate text-xs"
                  style="color: var(--ink-muted);"
                >
                  {{ community.description }}
                </p>
              </td>
              <td class="px-4 py-3.5">
                <span class="aw-badge aw-badge-accent">{{ formatRoleLabel(community.my_role) }}</span>
              </td>
              <td class="px-4 py-3.5">
                <span
                  class="aw-badge"
                  :class="community.is_archived ? 'aw-badge-neutral' : 'aw-badge-success'"
                >
                  {{ community.is_archived ? 'Archived' : 'Active' }}
                </span>
              </td>
              <td class="px-4 py-3.5 text-right tabular-nums">{{ community.members_count }}</td>
              <td class="px-4 py-3.5 tabular-nums" style="color: var(--ink-muted);">
                {{ community.running_schedules_count }} schedules, {{ community.events_count }} events
              </td>
              <td class="px-5 py-3.5 text-right">
                <RouterLink
                  :to="`/communities/${community.id}`"
                  class="font-semibold underline underline-offset-4"
                  style="color: var(--accent-soft-ink);"
                >
                  Manage
                </RouterLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <PaginationBar :meta="meta" @change="load" />

    <AppModal
      :open="createOpen"
      title="Create community"
      description="You will be assigned as the initial Owner of this community."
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
          <label for="new-comm-name" class="block text-sm font-medium">Community name</label>
          <input
            id="new-comm-name"
            v-model="createForm.name"
            type="text"
            class="aw-input"
            placeholder="e.g. Jakarta Morning Runners"
            required
          />
        </div>
        <div class="space-y-1.5">
          <label for="new-comm-desc" class="block text-sm font-medium">Description (optional)</label>
          <textarea
            id="new-comm-desc"
            v-model="createForm.description"
            class="aw-textarea"
            placeholder="Short description of the club and typical running sessions"
          />
        </div>
        <div class="flex flex-wrap justify-end gap-2 pt-2">
          <button type="button" class="aw-btn aw-btn-secondary" :disabled="saving" @click="createOpen = false">
            Cancel
          </button>
          <button type="submit" class="aw-btn aw-btn-primary" :disabled="saving">
            {{ saving ? 'Creating...' : 'Create community' }}
          </button>
        </div>
      </form>
    </AppModal>
  </AppShell>
</template>
