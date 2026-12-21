<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import AppShell from '@/layouts/AppShell.vue';
import AppModal from '@/components/AppModal.vue';
import PaginationBar from '@/components/PaginationBar.vue';
import StateBox from '@/components/StateBox.vue';
import { apiRequest, ApiError } from '@/api/client';
import { useToastStore } from '@/stores/toast';
import type { ApiResponse, CommunityDto, EventDto, PaginatedResponse, PaginationMeta } from '@/types/api';
import { browserTimezone, formatDateTime, formatEnumLabel } from '@/utils/format';

const toast = useToastStore();

const items = ref<EventDto[]>([]);
const communities = ref<CommunityDto[]>([]);
const meta = ref<PaginationMeta>({ current_page: 1, per_page: 15, total: 0, last_page: 1 });
const loading = ref(true);
const error = ref('');

const filters = reactive({
  community_id: '',
  search: '',
  status: '',
  page: 1,
});

const createOpen = ref(false);
const saving = ref(false);
const formError = ref('');
const posterFile = ref<File | null>(null);
const posterPreview = ref<string | null>(null);

const createForm = reactive({
  community_id: '',
  title: '',
  description: '',
  location_name: '',
  location_address: '',
  starts_at_local: '',
  ends_at_local: '',
  timezone: browserTimezone(),
  registration_starts_at_local: '',
  registration_ends_at_local: '',
  capacity: '',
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
    const res = await apiRequest<PaginatedResponse<EventDto>>('/api/v1/events', {
      query: {
        community_id: filters.community_id,
        search: filters.search,
        status: filters.status,
        page: filters.page,
      },
    });
    items.value = res.data;
    meta.value = res.meta;
  } catch (err) {
    error.value = err instanceof ApiError ? err.firstError() : 'Could not load events.';
  } finally {
    loading.value = false;
  }
}

function revokePreview(): void {
  if (posterPreview.value) {
    URL.revokeObjectURL(posterPreview.value);
    posterPreview.value = null;
  }
}

function onPosterSelected(event: Event): void {
  revokePreview();
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0] ?? null;
  posterFile.value = file;
  if (file) {
    posterPreview.value = URL.createObjectURL(file);
  }
}

function openCreate(): void {
  revokePreview();
  posterFile.value = null;
  createForm.community_id = filters.community_id || (communities.value[0]?.id ? String(communities.value[0].id) : '');
  createForm.title = '';
  createForm.description = '';
  createForm.location_name = '';
  createForm.location_address = '';
  createForm.starts_at_local = '';
  createForm.ends_at_local = '';
  createForm.timezone = browserTimezone();
  createForm.registration_starts_at_local = '';
  createForm.registration_ends_at_local = '';
  createForm.capacity = '';
  formError.value = '';
  createOpen.value = true;
}

async function submitCreate(): Promise<void> {
  saving.value = true;
  formError.value = '';
  try {
    const fd = new FormData();
    fd.append('community_id', createForm.community_id);
    fd.append('title', createForm.title);
    if (createForm.description) fd.append('description', createForm.description);
    fd.append('location_name', createForm.location_name);
    if (createForm.location_address) fd.append('location_address', createForm.location_address);
    fd.append('starts_at_local', createForm.starts_at_local);
    fd.append('ends_at_local', createForm.ends_at_local);
    fd.append('timezone', createForm.timezone);
    if (createForm.registration_starts_at_local) {
      fd.append('registration_starts_at_local', createForm.registration_starts_at_local);
    }
    if (createForm.registration_ends_at_local) {
      fd.append('registration_ends_at_local', createForm.registration_ends_at_local);
    }
    if (createForm.capacity) fd.append('capacity', createForm.capacity);
    if (posterFile.value) fd.append('poster', posterFile.value);

    await apiRequest<ApiResponse<EventDto>>('/api/v1/events', {
      method: 'POST',
      formData: fd,
    });
    createOpen.value = false;
    revokePreview();
    toast.success('Event saved as draft.');
    await load(1);
  } catch (err) {
    formError.value = err instanceof ApiError ? err.firstError() : 'Could not create event.';
  } finally {
    saving.value = false;
  }
}

function statusBadgeClass(status: EventDto['status']): string {
  if (status === 'published') return 'aw-badge-success';
  if (status === 'cancelled') return 'aw-badge-danger';
  if (status === 'completed') return 'aw-badge-neutral';
  return 'aw-badge-warning';
}

onBeforeUnmount(revokePreview);

onMounted(async () => {
  await loadCommunities();
  await load(1);
});
</script>

<template>
  <AppShell title="Events" subtitle="Draft, upload posters, and publish community race events.">
    <template #header-actions>
      <button
        type="button"
        class="aw-btn aw-btn-primary aw-btn-sm"
        :disabled="communities.length === 0"
        @click="openCreate"
      >
        Create event
      </button>
    </template>

    <form
      class="aw-sheet grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_210px_180px_auto]"
      @submit.prevent="load(1)"
    >
      <div class="space-y-1">
        <label for="ev-search" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Title
        </label>
        <input id="ev-search" v-model="filters.search" type="search" class="aw-input" placeholder="Search event title" />
      </div>
      <div class="space-y-1">
        <label for="ev-comm" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Community
        </label>
        <select id="ev-comm" v-model="filters.community_id" class="aw-select">
          <option value="">All communities</option>
          <option v-for="c in communities" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
        </select>
      </div>
      <div class="space-y-1">
        <label for="ev-status" class="block text-xs font-semibold" style="color: var(--ink-muted);">
          Status
        </label>
        <select id="ev-status" v-model="filters.status" class="aw-select">
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="cancelled">Cancelled</option>
          <option value="completed">Completed</option>
        </select>
      </div>
      <div class="flex items-end">
        <button type="submit" class="aw-btn aw-btn-secondary w-full lg:w-auto">
          Apply filters
        </button>
      </div>
    </form>

    <section class="aw-sheet overflow-hidden" aria-label="Events list">
      <StateBox v-if="loading" kind="loading" title="Loading events" description="Fetching drafts and published community events." />
      <StateBox
        v-else-if="error"
        kind="error"
        title="Could not load events"
        :description="error"
        action-label="Retry"
        @action="load(filters.page)"
      />
      <StateBox
        v-else-if="items.length === 0"
        kind="empty"
        title="No events found"
        description="Create a draft event and upload a poster when ready to publish."
        :action-label="communities.length > 0 ? 'Create event' : undefined"
        @action="openCreate"
      />
      <div v-else class="w-full overflow-x-auto">
        <table class="w-full min-w-[800px] text-left text-sm">
          <thead>
            <tr
              class="border-b text-xs font-semibold"
              style="border-color: var(--border); background-color: var(--surface-muted); color: var(--ink-muted);"
            >
              <th class="px-5 py-3">Event</th>
              <th class="px-4 py-3">Community</th>
              <th class="px-4 py-3">Schedule</th>
              <th class="px-4 py-3">Venue</th>
              <th class="px-4 py-3">Status</th>
              <th class="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="ev in items"
              :key="ev.id"
              class="border-b last:border-0"
              style="border-color: var(--border);"
            >
              <td class="px-5 py-3.5">
                <RouterLink
                  :to="`/events/${ev.id}`"
                  class="font-semibold hover:underline underline-offset-4"
                >
                  {{ ev.title }}
                </RouterLink>
                <p class="mt-0.5 text-xs" style="color: var(--ink-muted);">/{{ ev.slug }}</p>
              </td>
              <td class="px-4 py-3.5">{{ ev.community.name }}</td>
              <td class="px-4 py-3.5 tabular-nums">
                {{ formatDateTime(ev.starts_at, ev.timezone) }}
              </td>
              <td class="px-4 py-3.5">{{ ev.location_name }}</td>
              <td class="px-4 py-3.5">
                <span class="aw-badge" :class="statusBadgeClass(ev.status)">
                  {{ formatEnumLabel(ev.status) }}
                </span>
              </td>
              <td class="px-5 py-3.5 text-right">
                <RouterLink
                  :to="`/events/${ev.id}`"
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
      title="Create event"
      description="New events save as drafts. A JPEG, PNG, or WebP poster is required before publishing."
      max-width-class="max-w-3xl"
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
          <label for="new-ev-comm" class="block text-sm font-medium">Community</label>
          <select id="new-ev-comm" v-model="createForm.community_id" class="aw-select" required>
            <option v-for="c in communities" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
          </select>
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <label for="new-ev-title" class="block text-sm font-medium">Event title</label>
          <input id="new-ev-title" v-model="createForm.title" type="text" class="aw-input" placeholder="e.g. City 10K Fun Run" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-ev-start" class="block text-sm font-medium">Starts at</label>
          <input id="new-ev-start" v-model="createForm.starts_at_local" type="datetime-local" class="aw-input" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-ev-end" class="block text-sm font-medium">Ends at</label>
          <input id="new-ev-end" v-model="createForm.ends_at_local" type="datetime-local" class="aw-input" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-ev-tz" class="block text-sm font-medium">Timezone</label>
          <input id="new-ev-tz" v-model="createForm.timezone" type="text" class="aw-input" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-ev-cap" class="block text-sm font-medium">Participant capacity (optional)</label>
          <input id="new-ev-cap" v-model="createForm.capacity" type="number" min="1" class="aw-input" placeholder="200" />
        </div>

        <div class="space-y-1.5">
          <label for="new-ev-venue" class="block text-sm font-medium">Venue name</label>
          <input id="new-ev-venue" v-model="createForm.location_name" type="text" class="aw-input" placeholder="Venue name" required />
        </div>

        <div class="space-y-1.5">
          <label for="new-ev-addr" class="block text-sm font-medium">Venue address (optional)</label>
          <input id="new-ev-addr" v-model="createForm.location_address" type="text" class="aw-input" placeholder="Street address" />
        </div>

        <div class="space-y-1.5">
          <label for="new-ev-rstart" class="block text-sm font-medium">Registration opens (optional)</label>
          <input id="new-ev-rstart" v-model="createForm.registration_starts_at_local" type="datetime-local" class="aw-input" />
        </div>

        <div class="space-y-1.5">
          <label for="new-ev-rend" class="block text-sm font-medium">Registration closes (optional)</label>
          <input id="new-ev-rend" v-model="createForm.registration_ends_at_local" type="datetime-local" class="aw-input" />
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <label for="new-ev-poster" class="block text-sm font-medium">Event poster (optional for draft)</label>
          <input
            id="new-ev-poster"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="aw-input py-2"
            @change="onPosterSelected"
          />
          <img
            v-if="posterPreview"
            :src="posterPreview"
            alt="Selected poster preview"
            width="240"
            height="300"
            class="mt-2 h-48 w-auto rounded-lg border object-contain"
            style="border-color: var(--border);"
          />
        </div>

        <div class="space-y-1.5 sm:col-span-2">
          <label for="new-ev-desc" class="block text-sm font-medium">Description</label>
          <textarea id="new-ev-desc" v-model="createForm.description" class="aw-textarea" placeholder="Event details, route info, and check-in instructions" />
        </div>

        <div class="flex justify-end gap-2 pt-2 sm:col-span-2">
          <button type="button" class="aw-btn aw-btn-secondary" :disabled="saving" @click="createOpen = false">
            Cancel
          </button>
          <button type="submit" class="aw-btn aw-btn-primary" :disabled="saving">
            {{ saving ? 'Saving draft...' : 'Save as draft' }}
          </button>
        </div>
      </form>
    </AppModal>
  </AppShell>
</template>
