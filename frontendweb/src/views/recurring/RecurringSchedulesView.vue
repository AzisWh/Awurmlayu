<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue';
import AppShell from '@/layouts/AppShell.vue';
import AppModal from '@/components/AppModal.vue';
import PaginationBar from '@/components/PaginationBar.vue';
import StateBox from '@/components/StateBox.vue';
import { apiRequest, ApiError } from '@/api/client';
import { useToastStore } from '@/stores/toast';
import type {
  ApiResponse,
  CommunityDto,
  PaginatedResponse,
  PaginationMeta,
  RecurringScheduleDto,
} from '@/types/api';
import { browserTimezone, formatDate, formatEnumLabel, formatRecurrencePattern, todayIsoDate } from '@/utils/format';

const toast = useToastStore();

const weekdayOptions = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 7, label: 'Sun' },
];

const items = ref<RecurringScheduleDto[]>([]);
const communities = ref<CommunityDto[]>([]);
const meta = ref<PaginationMeta>({ current_page: 1, per_page: 15, total: 0, last_page: 1 });
const loading = ref(true);
const error = ref('');

const filters = reactive({
  community_id: '',
  search: '',
  active: '',
  frequency: '',
  page: 1,
});

const createOpen = ref(false);
const saving = ref(false);
const formError = ref('');
const createForm = reactive<{
  community_id: string;
  title: string;
  description: string;
  start_time: string;
  duration_minutes: string;
  location: string;
  distance_km: string;
  difficulty: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  weekdays: number[];
  day_of_month: string;
  starts_on: string;
  ends_on: string;
  timezone: string;
  is_active: boolean;
}>({
  community_id: '',
  title: '',
  description: '',
  start_time: '06:00',
  duration_minutes: '60',
  location: '',
  distance_km: '',
  difficulty: 'intermediate',
  frequency: 'weekly',
  weekdays: [6],
  day_of_month: '1',
  starts_on: todayIsoDate(),
  ends_on: '',
  timezone: browserTimezone(),
  is_active: true,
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
    const res = await apiRequest<PaginatedResponse<RecurringScheduleDto>>('/api/v1/recurring-schedules', {
      query: {
        community_id: filters.community_id,
        search: filters.search,
        active: filters.active,
        frequency: filters.frequency,
        page: filters.page,
      },
    });
    items.value = res.data;
    meta.value = res.meta;
  } catch (err) {
    error.value = err instanceof ApiError ? err.firstError() : 'Could not load recurring schedules.';
  } finally {
    loading.value = false;
  }
}

function toggleWeekday(day: number): void {
  if (createForm.weekdays.includes(day)) {
    createForm.weekdays = createForm.weekdays.filter((d) => d !== day);
  } else {
    createForm.weekdays = [...createForm.weekdays, day].sort((a, b) => a - b);
  }
}

function openCreate(): void {
  const defaultCommunityId = filters.community_id || (communities.value[0]?.id ? String(communities.value[0].id) : '');
  createForm.community_id = defaultCommunityId;
  createForm.title = '';
  createForm.description = '';
  createForm.start_time = '06:00';
  createForm.duration_minutes = '60';
  createForm.location = '';
  createForm.distance_km = '';
  createForm.difficulty = 'intermediate';
  createForm.frequency = 'weekly';
  createForm.weekdays = [6];
  createForm.day_of_month = '1';
  createForm.starts_on = todayIsoDate();
  createForm.ends_on = '';
  createForm.timezone = browserTimezone();
  createForm.is_active = true;
  formError.value = '';
  createOpen.value = true;
}

async function submitCreate(): Promise<void> {
  saving.value = true;
  formError.value = '';
  try {
    const res = await apiRequest<ApiResponse<{ generated_occurrences: number }>>('/api/v1/recurring-schedules', {
      method: 'POST',
      body: {
        community_id: Number(createForm.community_id),
        title: createForm.title,
        description: createForm.description || null,
        start_time: createForm.start_time,
        duration_minutes: createForm.duration_minutes ? Number(createForm.duration_minutes) : null,
        location: createForm.location || null,
        distance_km: createForm.distance_km ? Number(createForm.distance_km) : null,
        difficulty: createForm.difficulty || null,
        frequency: createForm.frequency,
        weekdays: createForm.frequency === 'weekly' ? createForm.weekdays : null,
        day_of_month: createForm.frequency === 'monthly' ? Number(createForm.day_of_month) : null,
        starts_on: createForm.starts_on,
        ends_on: createForm.ends_on || null,
        timezone: createForm.timezone,
        is_active: createForm.is_active,
      },
    });
    createOpen.value = false;
    const count = res.data?.generated_occurrences ?? 0;
    toast.success(`Recurring rule created (${count} upcoming occurrences generated).`);
    await load(1);
  } catch (err) {
    formError.value = err instanceof ApiError ? err.firstError() : 'Could not create recurring rule.';
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  await loadCommunities();
  await load(1);
});
</script>

<template>
  <AppShell
    title="Recurring Rules"
    subtitle="Templates that automatically generate upcoming running schedules."
  >
    <template #header-actions>
      <button
        type="button"
        class="aw-btn aw-btn-primary aw-btn-sm"
        :disabled="communities.length === 0"
        @click="openCreate"
      >
        Create recurring rule
      </button>
    </template>

    <form
      class="aw-sheet grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5"
      @submit.prevent="load(1)"
    >
      <div class="space-y-1">
        <label for="rec-search" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Title
        </label>
        <input id="rec-search" v-model="filters.search" type="search" class="aw-input" placeholder="Search template" />
      </div>
      <div class="space-y-1">
        <label for="rec-comm" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Community
        </label>
        <select id="rec-comm" v-model="filters.community_id" class="aw-select">
          <option value="">All communities</option>
          <option v-for="c in communities" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
        </select>
      </div>
      <div class="space-y-1">
        <label for="rec-status" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Status
        </label>
        <select id="rec-status" v-model="filters.active" class="aw-select">
          <option value="">All statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
      </div>
      <div class="space-y-1">
        <label for="rec-freq" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Frequency
        </label>
        <select id="rec-freq" v-model="filters.frequency" class="aw-select">
          <option value="">All frequencies</option>
          <option value="daily">Daily</option>
          <option value="weekly">Weekly</option>
          <option value="monthly">Monthly</option>
        </select>
      </div>
      <div class="flex items-end">
        <button type="submit" class="aw-btn aw-btn-secondary w-full">
          Apply filters
        </button>
      </div>
    </form>

    <section class="aw-sheet overflow-hidden" aria-label="Recurring rules list">
      <StateBox v-if="loading" kind="loading" title="Loading recurring rules" description="Fetching schedule templates." />
      <StateBox
        v-else-if="error"
        kind="error"
        title="Could not load recurring rules"
        :description="error"
        action-label="Retry"
        @action="load(filters.page)"
      />
      <StateBox
        v-else-if="items.length === 0"
        kind="empty"
        title="No recurring rules found"
        description="Create a daily, weekly, or monthly rule to auto-generate upcoming runs."
        :action-label="communities.length > 0 ? 'Create recurring rule' : undefined"
        @action="openCreate"
      />
      <div v-else class="w-full overflow-x-auto">
        <table class="w-full min-w-[820px] text-left text-sm">
          <thead>
            <tr
              class="border-b text-xs font-semibold"
              style="border-color: var(--border); background-color: var(--surface-muted); color: var(--ink-muted);"
            >
              <th class="px-5 py-3">Template</th>
              <th class="px-4 py-3">Community</th>
              <th class="px-4 py-3">Recurrence</th>
              <th class="px-4 py-3">Start time</th>
              <th class="px-4 py-3">Period</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in items"
              :key="item.id"
              class="border-b last:border-0"
              style="border-color: var(--border);"
            >
              <td class="px-5 py-3.5">
                <RouterLink
                  :to="`/recurring-schedules/${item.id}`"
                  class="font-semibold hover:underline underline-offset-4"
                >
                  {{ item.title }}
                </RouterLink>
                <p v-if="item.description" class="mt-0.5 max-w-xs truncate text-xs" style="color: var(--ink-muted);">
                  {{ item.description }}
                </p>
              </td>
              <td class="px-4 py-3.5">{{ item.community.name }}</td>
              <td class="px-4 py-3.5">
                <span class="aw-badge aw-badge-neutral">{{ formatEnumLabel(item.frequency) }}</span>
                <p class="mt-1 text-xs" style="color: var(--ink-muted);">
                  {{ formatRecurrencePattern(item.frequency, item.weekdays, item.day_of_month) }}
                </p>
              </td>
              <td class="px-4 py-3.5 tabular-nums">
                <p class="font-medium">{{ item.start_time }}</p>
                <p class="text-xs" style="color: var(--ink-muted);">{{ item.timezone }}</p>
              </td>
              <td class="px-4 py-3.5 tabular-nums">
                <p>{{ formatDate(item.starts_on) }}</p>
                <p class="text-xs" style="color: var(--ink-muted);">
                  {{ item.ends_on ? `Through ${formatDate(item.ends_on)}` : 'No end date' }}
                </p>
              </td>
              <td class="px-4 py-3.5">
                <span class="aw-badge" :class="item.is_active ? 'aw-badge-success' : 'aw-badge-neutral'">
                  {{ item.is_active ? 'Active' : 'Inactive' }}
                </span>
              </td>
              <td class="px-5 py-3.5 text-right">
                <RouterLink
                  :to="`/recurring-schedules/${item.id}`"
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
      title="Create recurring rule"
      description="Each matching date in the upcoming 30-day window generates a separate running schedule."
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
          <label for="new-rec-comm" class="block text-sm font-medium">Community</label>
          <select id="new-rec-comm" v-model="createForm.community_id" class="aw-select" required>
            <option v-for="c in communities" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
          </select>
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <label for="new-rec-title" class="block text-sm font-medium">Title</label>
          <input id="new-rec-title" v-model="createForm.title" type="text" class="aw-input" placeholder="e.g. Saturday Tempo Run" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-rec-freq" class="block text-sm font-medium">Frequency</label>
          <select id="new-rec-freq" v-model="createForm.frequency" class="aw-select">
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>

        <div class="space-y-1.5">
          <label for="new-rec-time" class="block text-sm font-medium">Local start time</label>
          <input id="new-rec-time" v-model="createForm.start_time" type="time" class="aw-input" required />
        </div>

        <fieldset v-if="createForm.frequency === 'weekly'" class="space-y-2 sm:col-span-2">
          <legend class="text-sm font-medium">Weekdays</legend>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="day in weekdayOptions"
              :key="day.value"
              type="button"
              class="aw-btn aw-btn-sm"
              :class="createForm.weekdays.includes(day.value) ? 'aw-btn-primary' : 'aw-btn-secondary'"
              :aria-pressed="createForm.weekdays.includes(day.value)"
              @click="toggleWeekday(day.value)"
            >
              {{ day.label }}
            </button>
          </div>
        </fieldset>

        <div v-if="createForm.frequency === 'monthly'" class="space-y-1.5 sm:col-span-2">
          <label for="new-rec-dom" class="block text-sm font-medium">Day of month (1 to 31)</label>
          <input id="new-rec-dom" v-model="createForm.day_of_month" type="number" min="1" max="31" class="aw-input" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-rec-start" class="block text-sm font-medium">Starts on</label>
          <input id="new-rec-start" v-model="createForm.starts_on" type="date" class="aw-input" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-rec-end" class="block text-sm font-medium">Ends on (optional)</label>
          <input id="new-rec-end" v-model="createForm.ends_on" type="date" class="aw-input" />
        </div>

        <div class="space-y-1.5">
          <label for="new-rec-tz" class="block text-sm font-medium">Timezone</label>
          <input id="new-rec-tz" v-model="createForm.timezone" type="text" class="aw-input" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-rec-dur" class="block text-sm font-medium">Duration (minutes)</label>
          <input id="new-rec-dur" v-model="createForm.duration_minutes" type="number" min="1" class="aw-input" />
        </div>

        <div class="space-y-1.5">
          <label for="new-rec-loc" class="block text-sm font-medium">Meeting point</label>
          <input id="new-rec-loc" v-model="createForm.location" type="text" class="aw-input" placeholder="Meeting point" />
        </div>

        <div class="space-y-1.5">
          <label for="new-rec-dist" class="block text-sm font-medium">Distance (km)</label>
          <input id="new-rec-dist" v-model="createForm.distance_km" type="number" step="0.1" min="0.1" class="aw-input" />
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <label for="new-rec-diff" class="block text-sm font-medium">Difficulty</label>
          <select id="new-rec-diff" v-model="createForm.difficulty" class="aw-select">
            <option value="">Not specified</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <label for="new-rec-desc" class="block text-sm font-medium">Description</label>
          <textarea id="new-rec-desc" v-model="createForm.description" class="aw-textarea" />
        </div>

        <label class="flex items-center gap-2.5 text-sm font-medium sm:col-span-2">
          <input v-model="createForm.is_active" type="checkbox" class="size-4" />
          <span>Active immediately (generate upcoming occurrences on save)</span>
        </label>

        <div class="flex justify-end gap-2 pt-2 sm:col-span-2">
          <button type="button" class="aw-btn aw-btn-secondary" :disabled="saving" @click="createOpen = false">
            Cancel
          </button>
          <button type="submit" class="aw-btn aw-btn-primary" :disabled="saving">
            {{ saving ? 'Creating...' : 'Create recurring rule' }}
          </button>
        </div>
      </form>
    </AppModal>
  </AppShell>
</template>
