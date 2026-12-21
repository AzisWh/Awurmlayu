<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppShell from '@/layouts/AppShell.vue';
import AppModal from '@/components/AppModal.vue';
import StateBox from '@/components/StateBox.vue';
import { apiRequest, ApiError } from '@/api/client';
import { useToastStore } from '@/stores/toast';
import type { ApiResponse, ScheduleDto } from '@/types/api';
import { formatDate, formatEnumLabel } from '@/utils/format';

const route = useRoute();
const router = useRouter();
const toast = useToastStore();

const scheduleId = computed(() => Number(route.params.id));
const schedule = ref<ScheduleDto | null>(null);
const loading = ref(true);
const error = ref('');

const editOpen = ref(false);
const saving = ref(false);
const editError = ref('');
const editForm = reactive({
  title: '',
  description: '',
  schedule_date: '',
  start_time: '',
  timezone: 'UTC',
  duration_minutes: '',
  location: '',
  distance_km: '',
  difficulty: '',
});

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    const res = await apiRequest<ApiResponse<ScheduleDto>>(`/api/v1/schedules/${scheduleId.value}`);
    schedule.value = res.data;
  } catch (err) {
    error.value = err instanceof ApiError ? err.firstError() : 'Could not load schedule.';
  } finally {
    loading.value = false;
  }
}

function openEdit(): void {
  if (!schedule.value) return;
  editForm.title = schedule.value.title;
  editForm.description = schedule.value.description ?? '';
  editForm.schedule_date = schedule.value.schedule_date;
  editForm.start_time = schedule.value.starts_at_local.slice(11, 16);
  editForm.timezone = schedule.value.timezone;
  editForm.duration_minutes = schedule.value.duration_minutes ? String(schedule.value.duration_minutes) : '';
  editForm.location = schedule.value.location ?? '';
  editForm.distance_km = schedule.value.distance_km ? String(schedule.value.distance_km) : '';
  editForm.difficulty = schedule.value.difficulty ?? '';
  editError.value = '';
  editOpen.value = true;
}

async function submitEdit(): Promise<void> {
  saving.value = true;
  editError.value = '';
  try {
    const res = await apiRequest<ApiResponse<ScheduleDto>>(`/api/v1/schedules/${scheduleId.value}`, {
      method: 'PUT',
      body: {
        title: editForm.title,
        description: editForm.description || null,
        schedule_date: schedule.value?.recurring_schedule_id ? null : editForm.schedule_date,
        start_time: editForm.start_time,
        timezone: editForm.timezone,
        duration_minutes: editForm.duration_minutes ? Number(editForm.duration_minutes) : null,
        location: editForm.location || null,
        distance_km: editForm.distance_km ? Number(editForm.distance_km) : null,
        difficulty: editForm.difficulty || null,
      },
    });
    schedule.value = res.data;
    editOpen.value = false;
    toast.success('Running schedule updated.');
  } catch (err) {
    editError.value = err instanceof ApiError ? err.firstError() : 'Could not update schedule.';
  } finally {
    saving.value = false;
  }
}

async function runAction(action: 'cancel' | 'complete'): Promise<void> {
  const promptText =
    action === 'cancel'
      ? 'Cancel this running schedule?'
      : 'Mark this running schedule as completed?';
  if (!window.confirm(promptText)) return;

  try {
    const res = await apiRequest<ApiResponse<ScheduleDto>>(
      `/api/v1/schedules/${scheduleId.value}/${action}`,
      { method: 'PATCH' },
    );
    schedule.value = res.data;
    toast.success(action === 'cancel' ? 'Running schedule cancelled.' : 'Running schedule marked completed.');
  } catch (err) {
    toast.error(err instanceof ApiError ? err.firstError() : `Could not ${action} schedule.`);
  }
}

async function deleteSchedule(): Promise<void> {
  if (!window.confirm('Permanently delete this future one-time schedule?')) return;
  try {
    await apiRequest(`/api/v1/schedules/${scheduleId.value}`, { method: 'DELETE' });
    toast.success('One-time schedule deleted.');
    await router.push('/schedules');
  } catch (err) {
    toast.error(err instanceof ApiError ? err.firstError() : 'Could not delete schedule.');
  }
}

onMounted(() => void load());
</script>

<template>
  <AppShell
    :title="schedule?.title ?? 'Schedule detail'"
    :subtitle="schedule?.community.name ?? 'Loading schedule...'"
  >
    <template #header-actions>
      <RouterLink to="/schedules" class="aw-btn aw-btn-secondary aw-btn-sm">
        All schedules
      </RouterLink>
    </template>

    <section v-if="loading" class="aw-sheet">
      <StateBox kind="loading" title="Loading schedule" description="Fetching session details." />
    </section>

    <section v-else-if="error" class="aw-sheet">
      <StateBox kind="error" title="Could not load schedule" :description="error" action-label="Retry" @action="load" />
    </section>

    <template v-else-if="schedule">
      <section class="aw-sheet p-5 sm:p-6">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="space-y-2">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="aw-badge"
                :class="
                  schedule.status === 'completed'
                    ? 'aw-badge-success'
                    : schedule.status === 'cancelled'
                      ? 'aw-badge-danger'
                      : 'aw-badge-accent'
                "
              >
                {{ formatEnumLabel(schedule.status) }}
              </span>
              <span class="aw-badge aw-badge-neutral">{{ formatEnumLabel(schedule.period) }}</span>
              <span v-if="schedule.recurring_schedule_id" class="aw-badge aw-badge-neutral">
                Recurring occurrence
              </span>
            </div>
            <p class="text-sm" style="color: var(--ink-muted);">
              {{ schedule.community.name }}
            </p>
          </div>

          <div class="flex flex-wrap gap-2">
            <button v-if="schedule.can_edit" type="button" class="aw-btn aw-btn-secondary aw-btn-sm" @click="openEdit">
              Edit
            </button>
            <button
              v-if="schedule.can_cancel"
              type="button"
              class="aw-btn aw-btn-secondary aw-btn-sm"
              @click="runAction('cancel')"
            >
              Cancel
            </button>
            <button
              v-if="schedule.can_complete"
              type="button"
              class="aw-btn aw-btn-primary aw-btn-sm"
              @click="runAction('complete')"
            >
              Complete
            </button>
            <button
              v-if="schedule.can_delete"
              type="button"
              class="aw-btn aw-btn-danger aw-btn-sm"
              @click="deleteSchedule"
            >
              Delete
            </button>
          </div>
        </div>
      </section>

      <div class="grid gap-5 md:grid-cols-2">
        <section class="aw-sheet p-5 sm:p-6">
          <h2 class="font-display text-base font-semibold">Schedule timing</h2>
          <dl class="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Date</dt>
              <dd class="mt-1 text-base font-semibold tabular-nums">{{ formatDate(schedule.schedule_date) }}</dd>
            </div>
            <div>
              <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Start time</dt>
              <dd class="mt-1 text-base font-semibold tabular-nums">{{ schedule.starts_at_local.slice(11, 16) }}</dd>
            </div>
            <div>
              <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Timezone</dt>
              <dd class="mt-1 text-sm font-medium">{{ schedule.timezone }}</dd>
            </div>
            <div>
              <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Estimated duration</dt>
              <dd class="mt-1 text-sm font-medium tabular-nums">
                {{ schedule.duration_minutes ? `${schedule.duration_minutes} minutes` : 'Not specified' }}
              </dd>
            </div>
          </dl>
        </section>

        <section class="aw-sheet p-5 sm:p-6">
          <h2 class="font-display text-base font-semibold">Route &amp; effort</h2>
          <dl class="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Meeting point</dt>
              <dd class="mt-1 text-sm font-medium">{{ schedule.location || 'Not specified' }}</dd>
            </div>
            <div>
              <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Distance target</dt>
              <dd class="mt-1 text-sm font-medium tabular-nums">
                {{ schedule.distance_km ? `${schedule.distance_km} km` : 'Not specified' }}
              </dd>
            </div>
            <div>
              <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Difficulty</dt>
              <dd class="mt-1 text-sm font-medium">{{ formatEnumLabel(schedule.difficulty) }}</dd>
            </div>
            <div class="sm:col-span-2">
              <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Description</dt>
              <dd class="mt-1 whitespace-pre-wrap text-sm">{{ schedule.description || 'No description.' }}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div v-if="schedule.recurring_schedule_id">
        <RouterLink
          :to="`/recurring-schedules/${schedule.recurring_schedule_id}`"
          class="aw-btn aw-btn-secondary"
        >
          View parent recurring rule
        </RouterLink>
      </div>
    </template>

    <AppModal :open="editOpen" title="Edit running schedule" :busy="saving" @close="editOpen = false">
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
          <label for="ed-sched-title" class="block text-sm font-medium">Title</label>
          <input id="ed-sched-title" v-model="editForm.title" type="text" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="ed-sched-date" class="block text-sm font-medium">Date</label>
          <input
            id="ed-sched-date"
            v-model="editForm.schedule_date"
            type="date"
            class="aw-input"
            :disabled="Boolean(schedule?.recurring_schedule_id)"
            required
          />
          <p v-if="schedule?.recurring_schedule_id" class="text-xs" style="color: var(--ink-muted);">
            Fixed to preserve recurring occurrence identity.
          </p>
        </div>
        <div class="space-y-1.5">
          <label for="ed-sched-time" class="block text-sm font-medium">Start time</label>
          <input id="ed-sched-time" v-model="editForm.start_time" type="time" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="ed-sched-tz" class="block text-sm font-medium">Timezone</label>
          <input id="ed-sched-tz" v-model="editForm.timezone" type="text" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="ed-sched-dur" class="block text-sm font-medium">Duration (minutes)</label>
          <input id="ed-sched-dur" v-model="editForm.duration_minutes" type="number" min="1" class="aw-input" />
        </div>
        <div class="space-y-1.5">
          <label for="ed-sched-loc" class="block text-sm font-medium">Meeting point</label>
          <input id="ed-sched-loc" v-model="editForm.location" type="text" class="aw-input" />
        </div>
        <div class="space-y-1.5">
          <label for="ed-sched-dist" class="block text-sm font-medium">Distance (km)</label>
          <input id="ed-sched-dist" v-model="editForm.distance_km" type="number" step="0.1" min="0.1" class="aw-input" />
        </div>
        <div class="space-y-1.5 sm:col-span-2">
          <label for="ed-sched-diff" class="block text-sm font-medium">Difficulty</label>
          <select id="ed-sched-diff" v-model="editForm.difficulty" class="aw-select">
            <option value="">Not specified</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
        <div class="space-y-1.5 sm:col-span-2">
          <label for="ed-sched-desc" class="block text-sm font-medium">Description</label>
          <textarea id="ed-sched-desc" v-model="editForm.description" class="aw-textarea" />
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
