<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppShell from '@/layouts/AppShell.vue';
import AppModal from '@/components/AppModal.vue';
import StateBox from '@/components/StateBox.vue';
import { apiRequest, ApiError, fetchAuthenticatedBlobUrl } from '@/api/client';
import { useToastStore } from '@/stores/toast';
import type { ApiResponse, EventDto, EventRegistrationsPayload } from '@/types/api';
import { formatDateTime, formatEnumLabel } from '@/utils/format';

const route = useRoute();
const router = useRouter();
const toast = useToastStore();

const eventId = computed(() => Number(route.params.id));
const ev = ref<EventDto | null>(null);
const loading = ref(true);
const error = ref('');
const actionError = ref('');
const posterBlobUrl = ref<string | null>(null);

const regPayload = ref<EventRegistrationsPayload | null>(null);
const regLoading = ref(false);
const regError = ref('');
const checkInBusyUserId = ref<number | null>(null);

const editOpen = ref(false);
const saving = ref(false);
const editError = ref('');
const editPosterFile = ref<File | null>(null);
const editForm = reactive({
  title: '',
  description: '',
  location_name: '',
  location_address: '',
  starts_at_local: '',
  ends_at_local: '',
  timezone: 'UTC',
  registration_starts_at_local: '',
  registration_ends_at_local: '',
  capacity: '',
  remove_poster: false,
});

function clearPosterBlob(): void {
  if (posterBlobUrl.value) {
    URL.revokeObjectURL(posterBlobUrl.value);
    posterBlobUrl.value = null;
  }
}

async function refreshPoster(record: EventDto): Promise<void> {
  clearPosterBlob();
  if (record.poster_url) {
    posterBlobUrl.value = await fetchAuthenticatedBlobUrl(record.poster_url);
  }
}

async function loadRegistrations(): Promise<void> {
  regLoading.value = true;
  regError.value = '';
  try {
    const res = await apiRequest<ApiResponse<EventRegistrationsPayload>>(
      `/api/v1/events/${eventId.value}/registrations`,
    );
    regPayload.value = res.data;
  } catch (err) {
    regError.value = err instanceof ApiError ? err.firstError() : 'Could not load event registrations.';
  } finally {
    regLoading.value = false;
  }
}

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  actionError.value = '';
  try {
    const res = await apiRequest<ApiResponse<EventDto>>(`/api/v1/events/${eventId.value}`);
    ev.value = res.data;
    await Promise.all([refreshPoster(res.data), loadRegistrations()]);
  } catch (err) {
    error.value = err instanceof ApiError ? err.firstError() : 'Could not load event.';
  } finally {
    loading.value = false;
  }
}

async function checkInParticipant(userId: number, userName: string): Promise<void> {
  checkInBusyUserId.value = userId;
  actionError.value = '';
  try {
    await apiRequest(`/api/v1/events/${eventId.value}/attendance/check-in`, {
      method: 'POST',
      body: { user_id: userId },
    });
    toast.success(`${userName} checked in.`);
    await loadRegistrations();
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.firstError() : 'Could not check in participant.';
  } finally {
    checkInBusyUserId.value = null;
  }
}

async function undoCheckInParticipant(userId: number, userName: string): Promise<void> {
  checkInBusyUserId.value = userId;
  actionError.value = '';
  try {
    await apiRequest(`/api/v1/events/${eventId.value}/attendance/${userId}`, {
      method: 'DELETE',
    });
    toast.success(`Check-in removed for ${userName}.`);
    await loadRegistrations();
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.firstError() : 'Could not undo check-in.';
  } finally {
    checkInBusyUserId.value = null;
  }
}

function openEdit(): void {
  if (!ev.value) return;
  editPosterFile.value = null;
  editForm.title = ev.value.title;
  editForm.description = ev.value.description ?? '';
  editForm.location_name = ev.value.location_name;
  editForm.location_address = ev.value.location_address ?? '';
  editForm.starts_at_local = ev.value.starts_at_local;
  editForm.ends_at_local = ev.value.ends_at_local;
  editForm.timezone = ev.value.timezone;
  editForm.registration_starts_at_local = ev.value.registration_starts_at_local ?? '';
  editForm.registration_ends_at_local = ev.value.registration_ends_at_local ?? '';
  editForm.capacity = ev.value.capacity ? String(ev.value.capacity) : '';
  editForm.remove_poster = false;
  editError.value = '';
  editOpen.value = true;
}

function onEditPosterSelected(event: Event): void {
  const input = event.target as HTMLInputElement;
  editPosterFile.value = input.files?.[0] ?? null;
}

async function submitEdit(): Promise<void> {
  saving.value = true;
  editError.value = '';
  try {
    const fd = new FormData();
    fd.append('title', editForm.title);
    if (editForm.description) fd.append('description', editForm.description);
    fd.append('location_name', editForm.location_name);
    if (editForm.location_address) fd.append('location_address', editForm.location_address);
    fd.append('starts_at_local', editForm.starts_at_local);
    fd.append('ends_at_local', editForm.ends_at_local);
    fd.append('timezone', editForm.timezone);
    if (editForm.registration_starts_at_local) {
      fd.append('registration_starts_at_local', editForm.registration_starts_at_local);
    }
    if (editForm.registration_ends_at_local) {
      fd.append('registration_ends_at_local', editForm.registration_ends_at_local);
    }
    if (editForm.capacity) fd.append('capacity', editForm.capacity);
    fd.append('remove_poster', String(editForm.remove_poster));
    if (editPosterFile.value) fd.append('poster', editPosterFile.value);

    const res = await apiRequest<ApiResponse<EventDto>>(`/api/v1/events/${eventId.value}`, {
      method: 'PUT',
      formData: fd,
    });
    ev.value = res.data;
    await refreshPoster(res.data);
    editOpen.value = false;
    actionError.value = '';
    toast.success('Event updated.');
  } catch (err) {
    editError.value = err instanceof ApiError ? err.firstError() : 'Could not update event.';
  } finally {
    saving.value = false;
  }
}

async function runLifecycleAction(action: 'publish' | 'cancel' | 'complete'): Promise<void> {
  const prompts = {
    publish: 'Publish this event? It will become visible to community members.',
    cancel: 'Cancel this published event? Its details and poster remain retained.',
    complete: 'Mark this event as completed?',
  };
  if (!window.confirm(prompts[action])) return;

  actionError.value = '';
  try {
    const res = await apiRequest<ApiResponse<EventDto>>(`/api/v1/events/${eventId.value}/${action}`, {
      method: 'PATCH',
    });
    ev.value = res.data;
    toast.success(res.message || `Event ${action}ed.`);
    await loadRegistrations();
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.firstError() : `Could not ${action} event.`;
  }
}

async function deleteDraft(): Promise<void> {
  if (!window.confirm('Permanently delete this draft event and its poster?')) return;
  try {
    await apiRequest(`/api/v1/events/${eventId.value}`, { method: 'DELETE' });
    toast.success('Draft event deleted.');
    await router.push('/events');
  } catch (err) {
    actionError.value = err instanceof ApiError ? err.firstError() : 'Could not delete event.';
  }
}

onBeforeUnmount(clearPosterBlob);
onMounted(() => void load());
</script>

<template>
  <AppShell
    :title="ev?.title ?? 'Event detail'"
    :subtitle="ev ? `${ev.community.name} · /${ev.slug}` : 'Loading event...'"
  >
    <template #header-actions>
      <RouterLink to="/events" class="aw-btn aw-btn-secondary aw-btn-sm">
        All events
      </RouterLink>
    </template>

    <section v-if="loading" class="aw-sheet">
      <StateBox kind="loading" title="Loading event" description="Fetching event schedule, poster, and status." />
    </section>

    <section v-else-if="error" class="aw-sheet">
      <StateBox kind="error" title="Could not load event" :description="error" action-label="Retry" @action="load" />
    </section>

    <template v-else-if="ev">
      <div
        v-if="actionError"
        role="alert"
        class="rounded-lg border px-4 py-3 text-sm font-medium"
        style="background-color: var(--danger-soft); color: var(--danger-soft-ink); border-color: var(--danger);"
      >
        {{ actionError }}
      </div>

      <section class="aw-sheet p-5 sm:p-6">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="aw-badge"
                :class="
                  ev.status === 'published'
                    ? 'aw-badge-success'
                    : ev.status === 'cancelled'
                      ? 'aw-badge-danger'
                      : ev.status === 'completed'
                        ? 'aw-badge-neutral'
                        : 'aw-badge-warning'
                "
              >
                {{ formatEnumLabel(ev.status) }}
              </span>
              <span class="text-xs" style="color: var(--ink-muted);">/{{ ev.slug }}</span>
            </div>
            <p class="text-sm" style="color: var(--ink-muted);">
              {{ ev.community.name }}
              <span v-if="ev.creator"> · Created by {{ ev.creator.name }}</span>
            </p>
          </div>

          <div class="flex flex-wrap gap-2">
            <button v-if="ev.can_edit" type="button" class="aw-btn aw-btn-secondary aw-btn-sm" @click="openEdit">
              Edit
            </button>
            <button
              v-if="ev.can_publish"
              type="button"
              class="aw-btn aw-btn-primary aw-btn-sm"
              @click="runLifecycleAction('publish')"
            >
              Publish
            </button>
            <button
              v-if="ev.can_cancel"
              type="button"
              class="aw-btn aw-btn-secondary aw-btn-sm"
              @click="runLifecycleAction('cancel')"
            >
              Cancel event
            </button>
            <button
              v-if="ev.can_complete"
              type="button"
              class="aw-btn aw-btn-secondary aw-btn-sm"
              @click="runLifecycleAction('complete')"
            >
              Mark completed
            </button>
            <button
              v-if="ev.can_delete"
              type="button"
              class="aw-btn aw-btn-danger aw-btn-sm"
              @click="deleteDraft"
            >
              Delete draft
            </button>
          </div>
        </div>
      </section>

      <div class="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div class="space-y-5">
          <section class="aw-sheet p-5 sm:p-6">
            <h2 class="font-display text-base font-semibold">Event schedule</h2>
            <dl class="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Starts</dt>
                <dd class="mt-1 text-base font-semibold tabular-nums">
                  {{ formatDateTime(ev.starts_at, ev.timezone) }}
                </dd>
              </div>
              <div>
                <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Ends</dt>
                <dd class="mt-1 text-base font-semibold tabular-nums">
                  {{ formatDateTime(ev.ends_at, ev.timezone) }}
                </dd>
              </div>
              <div>
                <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Timezone</dt>
                <dd class="mt-1 text-sm font-medium">{{ ev.timezone }}</dd>
              </div>
              <div>
                <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Capacity</dt>
                <dd class="mt-1 text-sm font-medium tabular-nums">
                  {{ ev.capacity ? `${ev.capacity} participants` : 'No limit set' }}
                </dd>
              </div>
            </dl>
          </section>

          <section class="aw-sheet p-5 sm:p-6">
            <h2 class="font-display text-base font-semibold">Venue &amp; details</h2>
            <dl class="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Venue</dt>
                <dd class="mt-1 text-sm font-medium">{{ ev.location_name }}</dd>
              </div>
              <div>
                <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Address</dt>
                <dd class="mt-1 text-sm font-medium">{{ ev.location_address || 'Not specified' }}</dd>
              </div>
              <div>
                <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Registration opens</dt>
                <dd class="mt-1 text-sm font-medium tabular-nums">
                  {{ ev.registration_starts_at ? formatDateTime(ev.registration_starts_at, ev.timezone) : 'Not specified' }}
                </dd>
              </div>
              <div>
                <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Registration closes</dt>
                <dd class="mt-1 text-sm font-medium tabular-nums">
                  {{ ev.registration_ends_at ? formatDateTime(ev.registration_ends_at, ev.timezone) : 'Not specified' }}
                </dd>
              </div>
              <div class="sm:col-span-2">
                <dt class="text-xs font-semibold" style="color: var(--ink-muted);">Description</dt>
                <dd class="mt-1 whitespace-pre-wrap text-sm">{{ ev.description || 'No description.' }}</dd>
              </div>
            </dl>
          </section>
        </div>

        <aside class="space-y-4">
          <div class="aw-sheet overflow-hidden">
            <div
              class="flex aspect-[4/5] w-full items-center justify-center"
              style="background-color: var(--surface-muted);"
            >
              <img
                v-if="posterBlobUrl"
                :src="posterBlobUrl"
                :alt="`${ev.title} poster`"
                width="300"
                height="375"
                class="h-full w-full object-contain"
              />
              <p v-else class="px-6 text-center text-sm" style="color: var(--ink-muted);">
                No poster uploaded yet
              </p>
            </div>
          </div>

          <p
            v-if="ev.status === 'draft'"
            class="rounded-lg border p-4 text-sm"
            style="border-color: var(--border); background-color: var(--surface); color: var(--ink-muted);"
          >
            Draft events stay visible only to Owners and Admins. Upload a JPEG, PNG, or WebP poster
            via Edit before publishing.
          </p>
        </aside>
      </div>

      <section class="aw-sheet overflow-hidden" aria-labelledby="registrations-heading">
        <div
          class="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"
          style="border-color: var(--border);"
        >
          <div>
            <h2 id="registrations-heading" class="font-display text-base font-semibold">
              Registrations &amp; attendance
            </h2>
            <p class="text-sm tabular-nums" style="color: var(--ink-muted);">
              <template v-if="regPayload">
                {{ regPayload.registered_count }}
                <template v-if="regPayload.capacity"> / {{ regPayload.capacity }}</template>
                registered · {{ regPayload.checked_in_count }} checked in
              </template>
              <template v-else>
                Track mobile participant sign-ups and race-day check-in.
              </template>
            </p>
          </div>
          <button
            type="button"
            class="aw-btn aw-btn-secondary aw-btn-sm"
            :disabled="regLoading"
            @click="loadRegistrations"
          >
            {{ regLoading ? 'Refreshing...' : 'Refresh list' }}
          </button>
        </div>

        <StateBox
          v-if="regLoading && !regPayload"
          kind="loading"
          title="Loading registrations"
          description="Fetching registered runners and check-in records."
        />

        <StateBox
          v-else-if="regError"
          kind="error"
          title="Could not load registrations"
          :description="regError"
          action-label="Retry"
          @action="loadRegistrations"
        />

        <StateBox
          v-else-if="!regPayload || regPayload.registrations.length === 0"
          kind="empty"
          title="No runners registered yet"
          description="Community members register for published events in the Awurawurun mobile app."
        />

        <div v-else class="w-full overflow-x-auto">
          <table class="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr
                class="border-b text-xs font-semibold"
                style="border-color: var(--border); background-color: var(--surface-muted); color: var(--ink-muted);"
              >
                <th class="px-5 py-3">Participant</th>
                <th class="px-4 py-3">Registration</th>
                <th class="px-4 py-3">Registered at</th>
                <th class="px-4 py-3">Attendance</th>
                <th class="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in regPayload.registrations"
                :key="row.id"
                class="border-b last:border-0"
                style="border-color: var(--border);"
              >
                <td class="px-5 py-3.5">
                  <p class="font-semibold">{{ row.user.name }}</p>
                  <p class="text-xs" style="color: var(--ink-muted);">{{ row.user.email }}</p>
                </td>
                <td class="px-4 py-3.5">
                  <span
                    class="aw-badge"
                    :class="row.status === 'registered' ? 'aw-badge-success' : 'aw-badge-neutral'"
                  >
                    {{ formatEnumLabel(row.status) }}
                  </span>
                </td>
                <td class="px-4 py-3.5 tabular-nums" style="color: var(--ink-muted);">
                  {{ formatDateTime(row.registered_at, ev.timezone) }}
                </td>
                <td class="px-4 py-3.5">
                  <div v-if="row.is_checked_in" class="space-y-0.5">
                    <span class="aw-badge aw-badge-accent">Checked in</span>
                    <p class="text-xs tabular-nums" style="color: var(--ink-muted);">
                      {{ formatDateTime(row.checked_in_at, ev.timezone) }}
                      <span v-if="row.checked_in_by_name"> · by {{ row.checked_in_by_name }}</span>
                    </p>
                  </div>
                  <span v-else class="text-xs" style="color: var(--ink-muted);">Not checked in</span>
                </td>
                <td class="px-5 py-3.5 text-right">
                  <button
                    v-if="row.is_checked_in"
                    type="button"
                    class="aw-btn aw-btn-secondary aw-btn-sm"
                    :disabled="checkInBusyUserId === row.user_id"
                    @click="undoCheckInParticipant(row.user_id, row.user.name)"
                  >
                    {{ checkInBusyUserId === row.user_id ? 'Updating...' : 'Undo check-in' }}
                  </button>
                  <button
                    v-else-if="row.status === 'registered' && (ev.status === 'published' || ev.status === 'completed')"
                    type="button"
                    class="aw-btn aw-btn-primary aw-btn-sm"
                    :disabled="checkInBusyUserId === row.user_id"
                    @click="checkInParticipant(row.user_id, row.user.name)"
                  >
                    {{ checkInBusyUserId === row.user_id ? 'Checking in...' : 'Check in' }}
                  </button>
                  <span v-else class="text-xs" style="color: var(--ink-muted);">
                    {{ row.status === 'cancelled' ? 'Cancelled' : 'Publish to check in' }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <AppModal :open="editOpen" title="Edit event" max-width-class="max-w-3xl" :busy="saving" @close="editOpen = false">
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
          <label for="ee-title" class="block text-sm font-medium">Event title</label>
          <input id="ee-title" v-model="editForm.title" type="text" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="ee-start" class="block text-sm font-medium">Starts at</label>
          <input id="ee-start" v-model="editForm.starts_at_local" type="datetime-local" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="ee-end" class="block text-sm font-medium">Ends at</label>
          <input id="ee-end" v-model="editForm.ends_at_local" type="datetime-local" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="ee-tz" class="block text-sm font-medium">Timezone</label>
          <input id="ee-tz" v-model="editForm.timezone" type="text" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="ee-cap" class="block text-sm font-medium">Capacity</label>
          <input id="ee-cap" v-model="editForm.capacity" type="number" min="1" class="aw-input" />
        </div>
        <div class="space-y-1.5">
          <label for="ee-venue" class="block text-sm font-medium">Venue name</label>
          <input id="ee-venue" v-model="editForm.location_name" type="text" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="ee-addr" class="block text-sm font-medium">Venue address</label>
          <input id="ee-addr" v-model="editForm.location_address" type="text" class="aw-input" />
        </div>
        <div class="space-y-1.5">
          <label for="ee-rstart" class="block text-sm font-medium">Registration opens</label>
          <input id="ee-rstart" v-model="editForm.registration_starts_at_local" type="datetime-local" class="aw-input" />
        </div>
        <div class="space-y-1.5">
          <label for="ee-rend" class="block text-sm font-medium">Registration closes</label>
          <input id="ee-rend" v-model="editForm.registration_ends_at_local" type="datetime-local" class="aw-input" />
        </div>
        <div class="space-y-1.5 sm:col-span-2">
          <label for="ee-poster" class="block text-sm font-medium">Replace or upload poster</label>
          <input
            id="ee-poster"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="aw-input py-2"
            @change="onEditPosterSelected"
          />
          <label v-if="ev?.poster_url && ev.status === 'draft'" class="mt-2 flex items-center gap-2 text-sm">
            <input v-model="editForm.remove_poster" type="checkbox" class="size-4" />
            <span>Remove existing poster</span>
          </label>
        </div>
        <div class="space-y-1.5 sm:col-span-2">
          <label for="ee-desc" class="block text-sm font-medium">Description</label>
          <textarea id="ee-desc" v-model="editForm.description" class="aw-textarea" />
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
