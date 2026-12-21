<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import AppShell from '@/layouts/AppShell.vue';
import AppModal from '@/components/AppModal.vue';
import PaginationBar from '@/components/PaginationBar.vue';
import StateBox from '@/components/StateBox.vue';
import { apiRequest, ApiError } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import { useToastStore } from '@/stores/toast';
import type {
  ApiResponse,
  CommunityLeaderboardPayload,
  CommunityMembersPayload,
} from '@/types/api';
import { formatDate, formatDuration, formatPace, formatRoleLabel } from '@/utils/format';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const toast = useToastStore();

const communityId = computed(() => Number(route.params.id));
const payload = ref<CommunityMembersPayload | null>(null);
const loading = ref(true);
const error = ref('');

const memberFilters = reactive({
  search: '',
  role: '',
  page: 1,
});

const editOpen = ref(false);
const editSaving = ref(false);
const editError = ref('');
const editForm = reactive({ name: '', description: '' });

const addOpen = ref(false);
const addSaving = ref(false);
const addError = ref('');
const addForm = reactive<{ email: string; role: 'owner' | 'admin' | 'member' }>({
  email: '',
  role: 'member',
});

const leaderboardPeriod = ref<'week' | 'month' | 'all'>('month');
const leaderboard = ref<CommunityLeaderboardPayload | null>(null);
const leaderboardLoading = ref(false);
const leaderboardError = ref('');

const LEADERBOARD_PERIODS: { value: 'week' | 'month' | 'all'; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'all', label: 'All time' },
];

async function loadLeaderboard(period: 'week' | 'month' | 'all' = leaderboardPeriod.value): Promise<void> {
  leaderboardPeriod.value = period;
  leaderboardLoading.value = true;
  leaderboardError.value = '';
  try {
    const res = await apiRequest<ApiResponse<CommunityLeaderboardPayload>>(
      `/api/v1/communities/${communityId.value}/leaderboard`,
      { query: { period } },
    );
    leaderboard.value = res.data;
  } catch (err) {
    leaderboardError.value =
      err instanceof ApiError ? err.firstError() : 'Could not load community leaderboard.';
  } finally {
    leaderboardLoading.value = false;
  }
}

async function load(page = memberFilters.page): Promise<void> {
  memberFilters.page = page;
  loading.value = true;
  error.value = '';
  try {
    const res = await apiRequest<ApiResponse<CommunityMembersPayload>>(
      `/api/v1/communities/${communityId.value}/members`,
      {
        query: {
          memberSearch: memberFilters.search,
          memberRole: memberFilters.role,
          page: memberFilters.page,
        },
      },
    );
    payload.value = res.data;
  } catch (err) {
    error.value = err instanceof ApiError ? err.firstError() : 'Could not load community detail.';
  } finally {
    loading.value = false;
  }
}

function openEdit(): void {
  if (!payload.value) return;
  editForm.name = payload.value.community.name;
  editForm.description = payload.value.community.description ?? '';
  editError.value = '';
  editOpen.value = true;
}

async function submitEdit(): Promise<void> {
  editSaving.value = true;
  editError.value = '';
  try {
    await apiRequest(`/api/v1/communities/${communityId.value}`, {
      method: 'PUT',
      body: { name: editForm.name, description: editForm.description || null },
    });
    editOpen.value = false;
    toast.success('Community updated.');
    await load();
  } catch (err) {
    editError.value = err instanceof ApiError ? err.firstError() : 'Failed to update community.';
  } finally {
    editSaving.value = false;
  }
}

async function archiveOrRestore(action: 'archive' | 'restore'): Promise<void> {
  const promptText =
    action === 'archive'
      ? 'Archive this community? Historical schedules and events remain preserved, and membership edits pause until restored.'
      : 'Restore this archived community to active status?';
  if (!window.confirm(promptText)) return;

  try {
    await apiRequest(`/api/v1/communities/${communityId.value}/${action}`, { method: 'PATCH' });
    toast.success(action === 'archive' ? 'Community archived.' : 'Community restored.');
    await load();
  } catch (err) {
    toast.error(err instanceof ApiError ? err.firstError() : `Could not ${action} community.`);
  }
}

async function deleteCommunity(): Promise<void> {
  if (!window.confirm('Permanently delete this community? This cannot be undone.')) return;
  try {
    await apiRequest(`/api/v1/communities/${communityId.value}`, { method: 'DELETE' });
    await auth.refreshProfile();
    toast.success('Community deleted.');
    await router.push('/communities');
  } catch (err) {
    toast.error(err instanceof ApiError ? err.firstError() : 'Could not delete community.');
  }
}

function openAddMember(): void {
  addForm.email = '';
  addForm.role = 'member';
  addError.value = '';
  addOpen.value = true;
}

async function submitAddMember(): Promise<void> {
  addSaving.value = true;
  addError.value = '';
  try {
    const res = await apiRequest<ApiResponse<unknown>>(
      `/api/v1/communities/${communityId.value}/members`,
      {
        method: 'POST',
        body: { email: addForm.email, role: addForm.role },
      },
    );
    addOpen.value = false;
    toast.success(res.message || 'Member added.');
    await load(1);
  } catch (err) {
    addError.value = err instanceof ApiError ? err.firstError() : 'Could not add member.';
  } finally {
    addSaving.value = false;
  }
}

async function changeMemberRole(membershipId: number, role: string): Promise<void> {
  try {
    await apiRequest(`/api/v1/communities/${communityId.value}/members/${membershipId}`, {
      method: 'PATCH',
      body: { role },
    });
    toast.success('Member role updated.');
    await load();
  } catch (err) {
    toast.error(err instanceof ApiError ? err.firstError() : 'Could not update role.');
    await load();
  }
}

async function removeMember(membershipId: number, userName: string): Promise<void> {
  if (!window.confirm(`Remove ${userName} from this community?`)) return;
  try {
    await apiRequest(`/api/v1/communities/${communityId.value}/members/${membershipId}`, {
      method: 'DELETE',
    });
    toast.success(`${userName} removed from community.`);
    await load();
  } catch (err) {
    toast.error(err instanceof ApiError ? err.firstError() : 'Could not remove member.');
  }
}

onMounted(() => {
  void load(1);
  void loadLeaderboard('month');
});
</script>

<template>
  <AppShell
    :title="payload?.community.name ?? 'Community detail'"
    :subtitle="payload ? `${formatRoleLabel(payload.community.my_role)} access` : 'Loading community...'"
  >
    <template #header-actions>
      <RouterLink to="/communities" class="aw-btn aw-btn-secondary aw-btn-sm">
        All communities
      </RouterLink>
    </template>

    <section v-if="loading" class="aw-sheet">
      <StateBox kind="loading" title="Loading community" description="Fetching community details and member roster." />
    </section>

    <section v-else-if="error" class="aw-sheet">
      <StateBox
        kind="error"
        title="Could not load community"
        :description="error"
        action-label="Try again"
        @action="load(memberFilters.page)"
      />
    </section>

    <template v-else-if="payload">
      <section class="aw-sheet p-5 sm:p-6">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0 space-y-2">
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="aw-badge"
                :class="payload.community.is_archived ? 'aw-badge-neutral' : 'aw-badge-success'"
              >
                {{ payload.community.is_archived ? 'Archived' : 'Active' }}
              </span>
              <span class="aw-badge aw-badge-accent">
                {{ formatRoleLabel(payload.community.my_role) }}
              </span>
              <span class="text-xs" style="color: var(--ink-muted);">
                Created {{ formatDate(payload.community.created_at) }}
              </span>
            </div>
            <p class="max-w-2xl text-sm" style="color: var(--ink-muted);">
              {{ payload.community.description || 'No community description recorded yet.' }}
            </p>
            <div class="flex flex-wrap gap-5 pt-1 text-sm tabular-nums">
              <span><strong>{{ payload.community.members_count }}</strong> members</span>
              <span><strong>{{ payload.community.running_schedules_count }}</strong> schedules</span>
              <span><strong>{{ payload.community.recurring_schedules_count }}</strong> recurring rules</span>
              <span><strong>{{ payload.community.events_count }}</strong> events</span>
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            <button
              v-if="payload.community.can_edit"
              type="button"
              class="aw-btn aw-btn-secondary aw-btn-sm"
              @click="openEdit"
            >
              Edit
            </button>
            <button
              v-if="payload.community.can_archive"
              type="button"
              class="aw-btn aw-btn-secondary aw-btn-sm"
              @click="archiveOrRestore('archive')"
            >
              Archive community
            </button>
            <button
              v-if="payload.community.can_restore"
              type="button"
              class="aw-btn aw-btn-primary aw-btn-sm"
              @click="archiveOrRestore('restore')"
            >
              Restore community
            </button>
            <button
              v-if="payload.community.can_delete"
              type="button"
              class="aw-btn aw-btn-danger aw-btn-sm"
              @click="deleteCommunity"
            >
              Delete community
            </button>
          </div>
        </div>
      </section>

      <!-- Members Roster -->
      <section class="aw-sheet overflow-hidden" aria-labelledby="members-heading">
        <div
          class="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"
          style="border-color: var(--border);"
        >
          <div>
            <h2 id="members-heading" class="font-display text-base font-semibold">
              Community members
            </h2>
            <p class="text-sm" style="color: var(--ink-muted);">
              {{
                payload.community.is_archived
                  ? 'Memberships are read-only while this community is archived.'
                  : 'Assign roles and manage club access.'
              }}
            </p>
          </div>
          <button
            v-if="payload.community.can_manage_members"
            type="button"
            class="aw-btn aw-btn-primary aw-btn-sm"
            @click="openAddMember"
          >
            Add member
          </button>
        </div>

        <form
          class="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-[1fr_190px_auto]"
          style="border-color: var(--border);"
          @submit.prevent="load(1)"
        >
          <div class="space-y-1">
            <label for="mem-search" class="block text-xs font-semibold" style="color: var(--ink-muted);">
              Search member
            </label>
            <input
              id="mem-search"
              v-model="memberFilters.search"
              type="search"
              class="aw-input"
              placeholder="Search name or email"
            />
          </div>
          <div class="space-y-1">
            <label for="mem-role" class="block text-xs font-semibold" style="color: var(--ink-muted);">
              Role
            </label>
            <select id="mem-role" v-model="memberFilters.role" class="aw-select">
              <option value="">All roles</option>
              <option value="owner">Owner</option>
              <option value="admin">Admin</option>
              <option value="member">Member</option>
            </select>
          </div>
          <div class="flex items-end">
            <button type="submit" class="aw-btn aw-btn-secondary w-full lg:w-auto">
              Filter roster
            </button>
          </div>
        </form>

        <StateBox
          v-if="payload.members.length === 0"
          kind="empty"
          title="No members match these filters"
          description="Adjust the search or add a registered user by email."
        />

        <div v-else class="w-full overflow-x-auto">
          <table class="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr
                class="border-b text-xs font-semibold"
                style="border-color: var(--border); background-color: var(--surface-muted); color: var(--ink-muted);"
              >
                <th class="px-5 py-3">Member</th>
                <th class="px-4 py-3">Community role</th>
                <th class="px-4 py-3">Account role</th>
                <th class="px-4 py-3">Joined</th>
                <th class="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="member in payload.members"
                :key="member.id"
                class="border-b last:border-0"
                style="border-color: var(--border);"
              >
                <td class="px-5 py-3.5">
                  <p class="font-semibold">{{ member.user.name }}</p>
                  <p class="text-xs" style="color: var(--ink-muted);">{{ member.user.email }}</p>
                </td>
                <td class="px-4 py-3.5">
                  <select
                    v-if="member.can_change_role"
                    :aria-label="`Change community role for ${member.user.name}`"
                    class="aw-select max-w-[140px]"
                    :value="member.role"
                    @change="changeMemberRole(member.id, ($event.target as HTMLSelectElement).value)"
                  >
                    <option v-for="roleOption in payload.assignable_roles" :key="roleOption" :value="roleOption">
                      {{ formatRoleLabel(roleOption) }}
                    </option>
                  </select>
                  <div v-else class="flex flex-wrap items-center gap-1.5">
                    <span class="aw-badge aw-badge-accent">{{ formatRoleLabel(member.role) }}</span>
                    <span v-if="member.is_last_owner" class="aw-badge aw-badge-neutral">Last owner</span>
                  </div>
                </td>
                <td class="px-4 py-3.5">
                  <span class="aw-badge aw-badge-neutral">{{ formatRoleLabel(member.user.account_role) }}</span>
                </td>
                <td class="px-4 py-3.5 tabular-nums" style="color: var(--ink-muted);">
                  {{ formatDate(member.created_at) }}
                </td>
                <td class="px-5 py-3.5 text-right">
                  <button
                    v-if="member.can_remove"
                    type="button"
                    class="aw-btn aw-btn-secondary aw-btn-sm"
                    @click="removeMember(member.id, member.user.name)"
                  >
                    Remove
                  </button>
                  <span v-else class="text-xs" style="color: var(--ink-muted);">Protected</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <PaginationBar :meta="payload.members_meta" @change="load" />

      <!-- Community Leaderboard -->
      <section class="aw-sheet overflow-hidden" aria-labelledby="leaderboard-heading">
        <div
          class="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"
          style="border-color: var(--border);"
        >
          <div>
            <h2 id="leaderboard-heading" class="font-display text-base font-semibold">
              Community leaderboard
            </h2>
            <p class="text-sm" style="color: var(--ink-muted);">
              Ranked by total recorded running distance from mobile GPS runs and GPX imports.
            </p>
          </div>
          <div class="flex flex-wrap gap-1.5" role="group" aria-label="Leaderboard timeframe">
            <button
              v-for="opt in LEADERBOARD_PERIODS"
              :key="opt.value"
              type="button"
              class="aw-btn aw-btn-sm"
              :class="leaderboardPeriod === opt.value ? 'aw-btn-primary' : 'aw-btn-secondary'"
              :aria-pressed="leaderboardPeriod === opt.value"
              :disabled="leaderboardLoading"
              @click="loadLeaderboard(opt.value)"
            >
              {{ opt.label }}
            </button>
          </div>
        </div>

        <StateBox
          v-if="leaderboardLoading && !leaderboard"
          kind="loading"
          title="Loading leaderboard"
          description="Aggregating community running distance and average pace."
        />

        <StateBox
          v-else-if="leaderboardError"
          kind="error"
          title="Could not load leaderboard"
          :description="leaderboardError"
          action-label="Retry"
          @action="loadLeaderboard(leaderboardPeriod)"
        />

        <StateBox
          v-else-if="!leaderboard || leaderboard.entries.length === 0"
          kind="empty"
          title="No runs logged for this period"
          description="Runs recorded in the Awurawurun mobile app or imported via GPX appear here automatically."
        />

        <div v-else class="w-full overflow-x-auto">
          <table class="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr
                class="border-b text-xs font-semibold"
                style="border-color: var(--border); background-color: var(--surface-muted); color: var(--ink-muted);"
              >
                <th class="px-5 py-3">Rank</th>
                <th class="px-4 py-3">Runner</th>
                <th class="px-4 py-3 text-right">Runs</th>
                <th class="px-4 py-3 text-right">Total distance</th>
                <th class="px-4 py-3 text-right">Moving time</th>
                <th class="px-5 py-3 text-right">Avg pace</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="entry in leaderboard.entries"
                :key="entry.user_id"
                class="border-b last:border-0"
                style="border-color: var(--border);"
              >
                <td class="px-5 py-3.5 font-semibold tabular-nums">
                  #{{ entry.rank }}
                </td>
                <td class="px-4 py-3.5 font-semibold">
                  {{ entry.user_name }}
                </td>
                <td class="px-4 py-3.5 text-right tabular-nums" style="color: var(--ink-muted);">
                  {{ entry.activities_count }}
                </td>
                <td class="px-4 py-3.5 text-right font-semibold tabular-nums">
                  {{ entry.total_distance_km.toFixed(2) }} km
                </td>
                <td class="px-4 py-3.5 text-right tabular-nums" style="color: var(--ink-muted);">
                  {{ formatDuration(entry.total_moving_time_seconds) }}
                </td>
                <td class="px-5 py-3.5 text-right tabular-nums" style="color: var(--ink-muted);">
                  {{ formatPace(entry.average_pace_sec_per_km) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>

    <!-- Edit Community Modal -->
    <AppModal
      :open="editOpen"
      title="Edit community"
      max-width-class="max-w-lg"
      :busy="editSaving"
      @close="editOpen = false"
    >
      <div
        v-if="editError"
        role="alert"
        class="mb-4 rounded-lg border px-3.5 py-2.5 text-sm font-medium"
        style="background-color: var(--danger-soft); color: var(--danger-soft-ink); border-color: var(--danger);"
      >
        {{ editError }}
      </div>
      <form class="space-y-4" @submit.prevent="submitEdit">
        <div class="space-y-1.5">
          <label for="edit-comm-name" class="block text-sm font-medium">Community name</label>
          <input id="edit-comm-name" v-model="editForm.name" type="text" class="aw-input" required />
        </div>
        <div class="space-y-1.5">
          <label for="edit-comm-desc" class="block text-sm font-medium">Description</label>
          <textarea id="edit-comm-desc" v-model="editForm.description" class="aw-textarea" />
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="aw-btn aw-btn-secondary" :disabled="editSaving" @click="editOpen = false">
            Cancel
          </button>
          <button type="submit" class="aw-btn aw-btn-primary" :disabled="editSaving">
            {{ editSaving ? 'Saving...' : 'Save changes' }}
          </button>
        </div>
      </form>
    </AppModal>

    <!-- Add Member Modal -->
    <AppModal
      :open="addOpen"
      title="Add community member"
      description="Enter the email address of an existing registered user."
      max-width-class="max-w-lg"
      :busy="addSaving"
      @close="addOpen = false"
    >
      <div
        v-if="addError"
        role="alert"
        class="mb-4 rounded-lg border px-3.5 py-2.5 text-sm font-medium"
        style="background-color: var(--danger-soft); color: var(--danger-soft-ink); border-color: var(--danger);"
      >
        {{ addError }}
      </div>
      <form class="space-y-4" @submit.prevent="submitAddMember">
        <div class="space-y-1.5">
          <label for="add-mem-email" class="block text-sm font-medium">User email</label>
          <input
            id="add-mem-email"
            v-model="addForm.email"
            type="email"
            class="aw-input"
            placeholder="email@example.com"
            required
          />
        </div>
        <div class="space-y-1.5">
          <label for="add-mem-role" class="block text-sm font-medium">Community role</label>
          <select id="add-mem-role" v-model="addForm.role" class="aw-select">
            <option
              v-for="roleOption in payload?.assignable_roles ?? ['admin', 'member']"
              :key="roleOption"
              :value="roleOption"
            >
              {{ formatRoleLabel(roleOption) }}
            </option>
          </select>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button type="button" class="aw-btn aw-btn-secondary" :disabled="addSaving" @click="addOpen = false">
            Cancel
          </button>
          <button type="submit" class="aw-btn aw-btn-primary" :disabled="addSaving">
            {{ addSaving ? 'Adding...' : 'Add member' }}
          </button>
        </div>
      </form>
    </AppModal>
  </AppShell>
</template>
