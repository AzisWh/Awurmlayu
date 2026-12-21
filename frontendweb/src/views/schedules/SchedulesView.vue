<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import AppShell from '@/layouts/AppShell.vue';
import AppModal from '@/components/AppModal.vue';
import PaginationBar from '@/components/PaginationBar.vue';
import StateBox from '@/components/StateBox.vue';
import { apiRequest, ApiError } from '@/api/client';
import { useToastStore } from '@/stores/toast';
import type { ApiResponse, CommunityDto, PaginatedResponse, PaginationMeta, ScheduleDto } from '@/types/api';
import { browserTimezone, formatDate, formatEnumLabel, todayIsoDate } from '@/utils/format';

const toast = useToastStore();

const items = ref<ScheduleDto[]>([]);
const communities = ref<CommunityDto[]>([]);
const meta = ref<PaginationMeta>({ current_page: 1, per_page: 15, total: 0, last_page: 1 });
const loading = ref(true);
const error = ref('');

const filters = reactive({
  community_id: '',
  search: '',
  status: '',
  from: '',
  to: '',
  period: 'all',
  page: 1,
});

const createOpen = ref(false);
const saving = ref(false);
const formError = ref('');
const createForm = reactive({
  community_id: '',
  title: '',
  description: '',
  schedule_date: todayIsoDate(),
  start_time: '06:30',
  timezone: browserTimezone(),
  duration_minutes: '60',
  location: '',
  distance_km: '',
  difficulty: 'beginner',
});

async function loadCommunities(): Promise<void> {
  try {
    const res = await apiRequest<PaginatedResponse<CommunityDto>>('/api/v1/communities', {
      query: { scope: 'admin', perPage: 100 },
    });
    communities.value = res.data;
  } catch {
    communities.value = [];
  }
}

async function load(page = filters.page): Promise<void> {
  filters.page = page;
  loading.value = true;
  error.value = '';
  try {
    const res = await apiRequest<PaginatedResponse<ScheduleDto>>('/api/v1/schedules', {
      query: {
        community_id: filters.community_id,
        search: filters.search,
        status: filters.status,
        from: filters.from,
        to: filters.to,
        period: filters.period === 'all' ? '' : filters.period,
        page: filters.page,
      },
    });
    items.value = res.data;
    meta.value = res.meta;
  } catch (err) {
    error.value = err instanceof ApiError ? err.firstError() : 'Could not load running schedules.';
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  const defaultCommunityId = filters.community_id || (communities.value[0]?.id ? String(communities.value[0].id) : '');
  createForm.community_id = defaultCommunityId;
  createForm.title = '';
  createForm.description = '';
  createForm.schedule_date = todayIsoDate();
  createForm.start_time = '06:30';
  createForm.timezone = browserTimezone();
  createForm.duration_minutes = '60';
  createForm.location = '';
  createForm.distance_km = '';
  createForm.difficulty = 'beginner';
  formError.value = '';
  createOpen.value = true;
}

async function submitCreate(): Promise<void> {
  saving.value = true;
  formError.value = '';
  try {
    await apiRequest<ApiResponse<ScheduleDto>>('/api/v1/schedules', {
      method: 'POST',
      body: {
        community_id: Number(createForm.community_id),
        title: createForm.title,
        description: createForm.description || null,
        schedule_date: createForm.schedule_date,
        start_time: createForm.start_time,
        timezone: createForm.timezone,
        duration_minutes: createForm.duration_minutes ? Number(createForm.duration_minutes) : null,
        location: createForm.location || null,
        distance_km: createForm.distance_km ? Number(createForm.distance_km) : null,
        difficulty: createForm.difficulty || null,
      },
    });
    createOpen.value = false;
    toast.success('Running schedule created.');
    await load(1);
  } catch (err) {
    formError.value = err instanceof ApiError ? err.firstError() : 'Failed to create running schedule.';
  } finally {
    saving.value = false;
  }
}

function statusBadgeClass(status: ScheduleDto['status']): string {
  if (status === 'completed') return 'aw-badge-success';
  if (status === 'cancelled') return 'aw-badge-danger';
  return 'aw-badge-accent';
}

onMounted(async () => {
  await loadCommunities();
  await load(1);
});
</script>

<template>
  <AppShell title="Running Schedules" subtitle="One-time sessions and generated recurring occurrences.">
    <template #header-actions>
      <button
        type="button"
        class="aw-btn aw-btn-primary aw-btn-sm"
        :disabled="communities.length === 0"
        @click="openCreate"
      >
        Create schedule
      </button>
    </template>

    <form
      class="aw-sheet grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6"
      @submit.prevent="load(1)"
    >
      <div class="space-y-1">
        <label for="sched-search" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Title
        </label>
        <input id="sched-search" v-model="filters.search" type="search" class="aw-input" placeholder="Search title" />
      </div>
      <div class="space-y-1">
        <label for="sched-comm" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Community
        </label>
        <select id="sched-comm" v-model="filters.community_id" class="aw-select">
          <option value="">All communities</option>
          <option v-for="c in communities" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
        </select>
      </div>
      <div class="space-y-1">
        <label for="sched-status" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Status
        </label>
        <select id="sched-status" v-model="filters.status" class="aw-select">
          <option value="">All statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="cancelled">Cancelled</option>
          <option value="completed">Completed</option>
        </select>
      </div>
      <div class="space-y-1">
        <label for="sched-period" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Period
        </label>
        <select id="sched-period" v-model="filters.period" class="aw-select">
          <option value="all">All dates</option>
          <option value="upcoming">Upcoming</option>
          <option value="past">Past</option>
        </select>
      </div>
      <div class="space-y-1">
        <label for="sched-from" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          From date
        </label>
        <input id="sched-from" v-model="filters.from" type="date" class="aw-input" />
      </div>
      <div class="space-y-1">
        <label for="sched-to" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          To date
        </label>
        <input id="sched-to" v-model="filters.to" type="date" class="aw-input" />
      </div>
      <div class="sm:col-span-2 lg:col-span-3 xl:col-span-6 flex justify-end">
        <button type="submit" class="aw-btn aw-btn-secondary w-full sm:w-auto">
          Apply filters
        </button>
      </div>
    </form>

    <section class="aw-sheet overflow-hidden" aria-label="Running schedules list">
      <StateBox v-if="loading" kind="loading" title="Loading schedules" description="Fetching running sessions across your communities." />
      <StateBox
        v-else-if="error"
        kind="error"
        title="Could not load running schedules"
        :description="error"
        action-label="Retry"
        @action="load(filters.page)"
      />
      <StateBox
        v-else-if="items.length === 0"
        kind="empty"
        title="No running schedules found"
        description="Adjust your filters or create a one-time running session."
        :action-label="communities.length > 0 ? 'Create schedule' : undefined"
        @action="openCreate"
      />
      <div v-else class="w-full overflow-x-auto">
        <table class="w-full min-w-[780px] text-left text-sm">
          <thead>
            <tr
              class="border-b text-xs font-semibold"
              style="border-color: var(--border); background-color: var(--surface-muted); color: var(--ink-muted);"
            >
              <th class="px-5 py-3">Activity</th>
              <th class="px-4 py-3">Community</th>
              <th class="px-4 py-3">Date &amp; time</th>
              <th class="px-4 py-3">Location</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="schedule in items"
              :key="schedule.id"
              class="border-b last:border-0"
              style="border-color: var(--border);"
            >
              <td class="px-5 py-3.5">
                <div class="flex flex-wrap items-center gap-2">
                  <RouterLink
                    :to="`/schedules/${schedule.id}`"
                    class="font-semibold hover:underline underline-offset-4"
                  >
                    {{ schedule.title }}
                  </RouterLink>
                  <span v-if="schedule.recurring_schedule_id" class="aw-badge aw-badge-neutral">
                    Recurring
                  </span>
                </div>
                <p v-if="schedule.distance_km || schedule.difficulty" class="mt-0.5 text-xs" style="color: var(--ink-muted);">
                  <span v-if="schedule.distance_km">{{ schedule.distance_km }} km</span>
                  <span v-if="schedule.distance_km && schedule.difficulty"> · </span>
                  <span v-if="schedule.difficulty">{{ formatEnumLabel(schedule.difficulty) }}</span>
                </p>
              </td>
              <td class="px-4 py-3.5">{{ schedule.community.name }}</td>
              <td class="px-4 py-3.5 tabular-nums">
                <p class="font-medium">{{ formatDate(schedule.schedule_date) }}</p>
                <p class="text-xs" style="color: var(--ink-muted);">
                  {{ schedule.starts_at_local.slice(11, 16) }} ({{ schedule.timezone }})
                </p>
              </td>
              <td class="px-4 py-3.5">{{ schedule.location || 'Not specified' }}</td>
              <td class="px-4 py-3.5">
                <span class="aw-badge" :class="statusBadgeClass(schedule.status)">
                  {{ formatEnumLabel(schedule.status) }}
                </span>
              </td>
              <td class="px-5 py-3.5 text-right">
                <RouterLink
                  :to="`/schedules/${schedule.id}`"
                  class="font-semibold underline underline-offset-4"
                  style="color: var(--accent-soft-ink);"
                >
                  View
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
      title="Create running schedule"
      description="Plan a one-time running session for one of your communities."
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

      <form class="grid gap-4 sm:grid-cols-2" @submit.prevent="submitCreate">
        <div class="space-y-1.5 sm:col-span-2">
          <label for="new-sched-comm" class="block text-sm font-medium">Community</label>
          <select id="new-sched-comm" v-model="createForm.community_id" class="aw-select" required>
            <option v-for="c in communities" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
          </select>
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <label for="new-sched-title" class="block text-sm font-medium">Title</label>
          <input
            id="new-sched-title"
            v-model="createForm.title"
            type="text"
            class="aw-input"
            placeholder="e.g. Saturday Easy 5K"
            required
          />
        </div>

        <div class="space-y-1.5">
          <label for="new-sched-date" class="block text-sm font-medium">Date</label>
          <input id="new-sched-date" v-model="createForm.schedule_date" type="date" class="aw-input" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-sched-time" class="block text-sm font-medium">Start time</label>
          <input id="new-sched-time" v-model="createForm.start_time" type="time" class="aw-input" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-sched-tz" class="block text-sm font-medium">Timezone (IANA)</label>
          <input id="new-sched-tz" v-model="createForm.timezone" type="text" class="aw-input" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-sched-dur" class="block text-sm font-medium">Duration (minutes)</label>
          <input id="new-sched-dur" v-model="createForm.duration_minutes" type="number" min="1" class="aw-input" placeholder="60" />
        </div>

        <div class="space-y-1.5">
          <label for="new-sched-loc" class="block text-sm font-medium">Meeting point</label>
          <input id="new-sched-loc" v-model="createForm.location" type="text" class="aw-input" placeholder="Meeting point name" />
        </div>

        <div class="space-y-1.5">
          <label for="new-sched-dist" class="block text-sm font-medium">Distance (km)</label>
          <input id="new-sched-dist" v-model="createForm.distance_km" type="number" step="0.1" min="0.1" class="aw-input" placeholder="5.0" />
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <label for="new-sched-diff" class="block text-sm font-medium">Difficulty</label>
          <select id="new-sched-diff" v-model="createForm.difficulty" class="aw-select">
            <option value="">Not specified</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <label for="new-sched-desc" class="block text-sm font-medium">Description</label>
          <textarea id="new-sched-desc" v-model="createForm.description" class="aw-textarea" placeholder="Pace group notes or route guidance" />
        </div>

        <div class="flex justify-end gap-2 pt-2 sm:col-span-2">
          <button type="button" class="aw-btn aw-btn-secondary" :disabled="saving" @click="createOpen = false">
            Cancel
          </button>
          <button type="submit" class="aw-btn aw-btn-primary" :disabled="saving">
            {{ saving ? 'Creating...' : 'Create schedule' }}
          </button>
        </div>
      </form>
    </AppModal>
  </AppShell>
</template>
