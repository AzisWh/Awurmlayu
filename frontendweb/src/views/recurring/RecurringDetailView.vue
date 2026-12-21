<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import AppShell from '@/layouts/AppShell.vue';
import AppModal from '@/components/AppModal.vue';
import PaginationBar from '@/components/PaginationBar.vue';
import StateBox from '@/components/StateBox.vue';
import { apiRequest, ApiError } from '@/api/client';
import { useToastStore } from '@/stores/toast';
import type { ApiResponse, RecurringScheduleDetailDto } from '@/types/api';
import { formatDate, formatEnumLabel, formatRecurrencePattern } from '@/utils/format';

const route = useRoute();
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

const recurringId = computed(() => Number(route.params.id));
const detail = ref<RecurringScheduleDetailDto | null>(null);
const loading = ref(true);
const error = ref('');
const page = ref(1);

const editOpen = ref(false);
const saving = ref(false);
const editError = ref('');
const editForm = reactive<{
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
  title: '',
  description: '',
  start_time: '06:00',
  duration_minutes: '',
  location: '',
  distance_km: '',
  difficulty: '',
  frequency: 'weekly',
  weekdays: [6],
  day_of_month: '1',
  starts_on: '',
  ends_on: '',
  timezone: 'UTC',
  is_active: true,
});

async function load(nextPage = page.value): Promise<void> {
  page.value = nextPage;
  loading.value = true;
  error.value = '';
  try {
    const res = await apiRequest<ApiResponse<RecurringScheduleDetailDto>>(
      `/api/v1/recurring-schedules/${recurringId.value}`,
      { query: { page: page.value } },
    );
    detail.value = res.data;
  } catch (err) {
    error.value = err instanceof ApiError ? err.firstError() : 'Could not load recurring rule.';
  } finally {
    loading.value = false;
  }
}

function toggleWeekday(day: number): void {
  if (editForm.weekdays.includes(day)) {
    editForm.weekdays = editForm.weekdays.filter((d) => d !== day);
  } else {
    editForm.weekdays = [...editForm.weekdays, day].sort((a, b) => a - b);
  }
}

function openEdit(): void {
  if (!detail.value) return;
  const t = detail.value.template;
  editForm.title = t.title;
  editForm.description = t.description ?? '';
  editForm.start_time = t.start_time;
  editForm.duration_minutes = t.duration_minutes ? String(t.duration_minutes) : '';
  editForm.location = t.location ?? '';
  editForm.distance_km = t.distance_km ? String(t.distance_km) : '';
  editForm.difficulty = t.difficulty ?? '';
  editForm.frequency = t.frequency;
  editForm.weekdays = t.weekdays ? [...t.weekdays] : [6];
  editForm.day_of_month = t.day_of_month ? String(t.day_of_month) : '1';
  editForm.starts_on = t.starts_on;
  editForm.ends_on = t.ends_on ?? '';
  editForm.timezone = t.timezone;
  editForm.is_active = t.is_active;
  editError.value = '';
  editOpen.value = true;
}

async function submitEdit(): Promise<void> {
  saving.value = true;
  editError.value = '';
  try {
    await apiRequest(`/api/v1/recurring-schedules/${recurringId.value}`, {
      method: 'PUT',
      body: {
        title: editForm.title,
        description: editForm.description || null,
        start_time: editForm.start_time,
        duration_minutes: editForm.duration_minutes ? Number(editForm.duration_minutes) : null,
        location: editForm.location || null,
        distance_km: editForm.distance_km ? Number(editForm.distance_km) : null,
        difficulty: editForm.difficulty || null,
        frequency: editForm.frequency,
        weekdays: editForm.frequency === 'weekly' ? editForm.weekdays : null,
        day_of_month: editForm.frequency === 'monthly' ? Number(editForm.day_of_month) : null,
        starts_on: editForm.starts_on,
        ends_on: editForm.ends_on || null,
        timezone: editForm.timezone,
        is_active: editForm.is_active,
      },
    });
    editOpen.value = false;
    toast.success('Recurring rule updated.');
    await load(1);
  } catch (err) {
    editError.value = err instanceof ApiError ? err.firstError() : 'Could not update recurring rule.';
  } finally {
    saving.value = false;
  }
}

async function toggleActive(): Promise<void> {
  if (!detail.value) return;
  const nextActive = !detail.value.template.is_active;
  if (
    !nextActive &&
    !window.confirm('Deactivate this template? Existing occurrences remain, and no future ones will generate.')
  ) {
    return;
  }
  try {
    await apiRequest(`/api/v1/recurring-schedules/${recurringId.value}/active`, {
      method: 'PATCH',
      body: { is_active: nextActive },
    });
    toast.success(nextActive ? 'Template activated.' : 'Template deactivated.');
    await load();
  } catch (err) {
    toast.error(err instanceof ApiError ? err.firstError() : 'Could not toggle status.');
  }
}

onMounted(() => void load(1));
</script>

<template>
  <AppShell
    :title="detail?.template.title ?? 'Recurring rule detail'"
    :subtitle="detail?.template.community.name ?? 'Loading recurring rule...'"
  >
    <template #header-actions>
      <RouterLink to="/recurring-schedules" class="aw-btn aw-btn-secondary aw-btn-sm">
        All recurring rules
      </RouterLink>
    </template>

    <section v-if="loading" class="aw-sheet">
      <StateBox kind="loading" title="Loading recurring rule" description="Fetching template settings and generated schedules." />
    </section>

    <section v-else-if="error" class="aw-sheet">
      <StateBox kind="error" title="Could not load recurring rule" :description="error" action-label="Retry" @action="load(page)" />
    </section>

    <template v-else-if="detail">
      <section class="aw-sheet p-5 sm:p-6">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="space-y-2">
            <div class="flex flex-wrap items-center gap-2">
              <span class="aw-badge" :class="detail.template.is_active ? 'aw-badge-success' : 'aw-badge-neutral'">
                {{ detail.template.is_active ? 'Active' : 'Inactive' }}
              </span>
              <span class="aw-badge aw-badge-accent">{{ formatEnumLabel(detail.template.frequency) }}</span>
            </div>
            <p class="font-display text-xl font-semibold">
              {{
                formatRecurrencePattern(
                  detail.template.frequency,
                  detail.template.weekdays,
                  detail.template.day_of_month,
                )
              }}
              at {{ detail.template.start_time }} ({{ detail.template.timezone }})
            </p>
            <p class="text-sm" style="color: var(--ink-muted);">
              Starts {{ formatDate(detail.template.starts_on) }}
              <span v-if="detail.template.ends_on"> through {{ formatDate(detail.template.ends_on) }}</span>
              <span v-else> with no end date</span>
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="aw-btn aw-btn-secondary aw-btn-sm" @click="openEdit">
              Edit rule
            </button>
            <button type="button" class="aw-btn aw-btn-primary aw-btn-sm" @click="toggleActive">
              {{ detail.template.is_active ? 'Deactivate' : 'Activate' }}
            </button>
          </div>
        </div>

        <dl class="mt-5 grid gap-4 border-t pt-5 sm:grid-cols-2 lg:grid-cols-4" style="border-color: var(--border);">
          <div>
            <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Meeting point</dt>
            <dd class="mt-1 text-sm font-medium">{{ detail.template.location || 'Not specified' }}</dd>
          </div>
          <div>
            <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Duration</dt>
            <dd class="mt-1 text-sm font-medium tabular-nums">
              {{ detail.template.duration_minutes ? `${detail.template.duration_minutes} minutes` : 'Not specified' }}
            </dd>
          </div>
          <div>
            <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Distance target</dt>
            <dd class="mt-1 text-sm font-medium tabular-nums">
              {{ detail.template.distance_km ? `${detail.template.distance_km} km` : 'Not specified' }}
            </dd>
          </div>
          <div>
            <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Difficulty</dt>
            <dd class="mt-1 text-sm font-medium">{{ formatEnumLabel(detail.template.difficulty) }}</dd>
          </div>
        </dl>
      </section>

      <section class="aw-sheet overflow-hidden" aria-labelledby="occurrences-heading">
        <div class="border-b px-5 py-4" style="border-color: var(--border);">
          <h2 id="occurrences-heading" class="font-display text-base font-semibold">
            Generated occurrences ({{ detail.occurrences_meta.total }})
          </h2>
          <p class="text-sm" style="color: var(--ink-muted);">
            Each generated date is an independent running schedule that can be edited, cancelled, or completed.
          </p>
        </div>

        <StateBox
          v-if="detail.occurrences.length === 0"
          kind="empty"
          title="No occurrences generated yet"
          description="Activate this rule or verify the start and end dates fall within the generation window."
        />

        <div v-else class="divide-y" style="border-color: var(--border);">
          <div
            v-for="occ in detail.occurrences"
            :key="occ.id"
            class="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
          >
            <div class="min-w-0">
              <p class="font-semibold">{{ occ.title }}</p>
              <p class="text-xs tabular-nums" style="color: var(--ink-muted);">
                {{ formatDate(occ.schedule_date) }} · {{ occ.starts_at_local.slice(11, 16) }} · {{ formatEnumLabel(occ.status) }}
              </p>
            </div>
            <RouterLink :to="`/schedules/${occ.id}`" class="aw-btn aw-btn-secondary aw-btn-sm">
              Manage occurrence
            </RouterLink>
          </div>
        </div>
      </section>

      <PaginationBar :meta="detail.occurrences_meta" @change="load" />
    </template>

    <AppModal :open="editOpen" title="Edit recurring rule" :busy="saving" @close="editOpen = false">
      <div
        v-if="editError"
        role="alert"
        class="mb-4 rounded-lg border px-3.5 py-2.5 text-sm font-medium"
        style="background-color: var(--danger-soft); color: var(--danger-soft-ink); border-color: var(--danger);"
      >
        {{ editError }}
      </div>
      <form class="grid gap-4 sm:grid-cols-2" @submit.prevent="submitEdit">
        <div class="space-y-1.5 sm:col-span-2">
          <label for="er-title" class="block text-sm font-medium">Title</label>
          <input id="er-title" v-model="editForm.title" type="text" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="er-freq" class="block text-sm font-medium">Frequency</label>
          <select id="er-freq" v-model="editForm.frequency" class="aw-select">
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>
        <div class="space-y-1.5">
          <label for="er-time" class="block text-sm font-medium">Start time</label>
          <input id="er-time" v-model="editForm.start_time" type="time" class="aw-input" required />
        </div>
        <fieldset v-if="editForm.frequency === 'weekly'" class="space-y-2 sm:col-span-2">
          <legend class="text-sm font-medium">Weekdays</legend>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="day in weekdayOptions"
              :key="day.value"
              type="button"
              class="aw-btn aw-btn-sm"
              :class="editForm.weekdays.includes(day.value) ? 'aw-btn-primary' : 'aw-btn-secondary'"
              :aria-pressed="editForm.weekdays.includes(day.value)"
              @click="toggleWeekday(day.value)"
            >
              {{ day.label }}
            </button>
          </div>
        </fieldset>
        <div v-if="editForm.frequency === 'monthly'" class="space-y-1.5 sm:col-span-2">
          <label for="er-dom" class="block text-sm font-medium">Day of month</label>
          <input id="er-dom" v-model="editForm.day_of_month" type="number" min="1" max="31" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="er-start" class="block text-sm font-medium">Starts on</label>
          <input id="er-start" v-model="editForm.starts_on" type="date" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="er-end" class="block text-sm font-medium">Ends on</label>
          <input id="er-end" v-model="editForm.ends_on" type="date" class="aw-input" />
        </div>
        <div class="space-y-1.5">
          <label for="er-tz" class="block text-sm font-medium">Timezone</label>
          <input id="er-tz" v-model="editForm.timezone" type="text" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="er-dur" class="block text-sm font-medium">Duration (minutes)</label>
          <input id="er-dur" v-model="editForm.duration_minutes" type="number" min="1" class="aw-input" />
        </div>
        <div class="space-y-1.5">
          <label for="er-loc" class="block text-sm font-medium">Meeting point</label>
          <input id="er-loc" v-model="editForm.location" type="text" class="aw-input" />
        </div>
        <div class="space-y-1.5">
          <label for="er-dist" class="block text-sm font-medium">Distance (km)</label>
          <input id="er-dist" v-model="editForm.distance_km" type="number" step="0.1" min="0.1" class="aw-input" />
        </div>
        <div class="space-y-1.5 sm:col-span-2">
          <label for="er-diff" class="block text-sm font-medium">Difficulty</label>
          <select id="er-diff" v-model="editForm.difficulty" class="aw-select">
            <option value="">Not specified</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
        <div class="space-y-1.5 sm:col-span-2">
          <label for="er-desc" class="block text-sm font-medium">Description</label>
          <textarea id="er-desc" v-model="editForm.description" class="aw-textarea" />
        </div>
        <div class="flex justify-end gap-2 pt-2 sm:col-span-2">
          <button type="button" class="aw-btn aw-btn-secondary" :disabled="saving" @click="editOpen = false">
            Cancel
          </button>
          <button type="submit" class="aw-btn aw-btn-primary" :disabled="saving">
            {{ saving ? 'Saving...' : 'Save changes' }}
          </button>
        </div>
      </form>
    </AppModal>
  </AppShell>
</template>
