<script setup lang="ts">
import { onMounted, ref } from 'vue';
import AppShell from '@/layouts/AppShell.vue';
import StateBox from '@/components/StateBox.vue';
import { apiRequest, ApiError } from '@/api/client';
import { useAuthStore } from '@/stores/auth';
import type { ApiResponse, DashboardResponse } from '@/types/api';
import { formatRoleLabel } from '@/utils/format';

const auth = useAuthStore();
const data = ref<DashboardResponse | null>(null);
const loading = ref(true);
const error = ref('');

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    const res = await apiRequest<ApiResponse<DashboardResponse>>('/api/v1/dashboard');
    data.value = res.data;
  } catch (err) {
    error.value = err instanceof ApiError ? err.firstError() : 'Could not load dashboard metrics.';
  } finally {
    loading.value = false;
  }
}

onMounted(() => void load());
</script>

<template>
  <AppShell
    title="Dashboard"
    :subtitle="`Signed in as ${auth.user?.name ?? ''} (${formatRoleLabel(auth.user?.role)})`"
  >
    <template #header-actions>
      <RouterLink to="/schedules" class="aw-btn aw-btn-primary aw-btn-sm">
        Manage schedules
      </RouterLink>
    </template>

    <section v-if="loading" class="aw-sheet">
      <StateBox kind="loading" title="Loading operations overview" description="Fetching community, schedule, and event counts from the API." />
    </section>

    <section v-else-if="error" class="aw-sheet">
      <StateBox
        kind="error"
        title="Could not load dashboard"
        :description="error"
        action-label="Try again"
        @action="load"
      />
    </section>

    <template v-else-if="data">
      <!-- Asymmetric editorial summary band: one clear focal metric + 3 supporting readouts -->
      <section aria-label="Operations summary" class="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div
          class="aw-sheet flex flex-col justify-between gap-5 p-6"
          style="border-color: var(--accent);"
        >
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p class="text-sm font-semibold" style="color: var(--accent-soft-ink);">
                Upcoming running schedules
              </p>
              <p class="font-display mt-2 text-5xl font-bold tabular-nums leading-none">
                {{ data.overview.running_schedules.upcoming }}
              </p>
              <p class="mt-2 text-sm" style="color: var(--ink-muted);">
                {{ data.overview.running_schedules.total }} total schedules recorded,
                {{ data.overview.running_schedules.completed }} completed.
              </p>
            </div>
            <RouterLink to="/schedules" class="aw-btn aw-btn-primary">
              Review upcoming runs
            </RouterLink>
          </div>

          <div
            class="flex flex-wrap gap-x-6 gap-y-2 border-t pt-4 text-sm"
            style="border-color: var(--border);"
          >
            <RouterLink to="/recurring-schedules" class="font-medium underline underline-offset-4">
              {{ data.overview.recurring_schedules.active }}
              {{ data.overview.recurring_schedules.active === 1 ? 'active recurring rule' : 'active recurring rules' }}
            </RouterLink>
            <RouterLink to="/events" class="font-medium underline underline-offset-4">
              {{ data.overview.events.draft }}
              {{ data.overview.events.draft === 1 ? 'draft event' : 'draft events' }} awaiting publish
            </RouterLink>
          </div>
        </div>

        <div class="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
          <div class="aw-sheet flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <p class="text-xs font-semibold" style="color: var(--ink-muted);">Communities</p>
              <p class="font-display mt-1 text-2xl font-bold tabular-nums">
                {{ data.overview.communities.total }}
              </p>
              <p class="text-xs" style="color: var(--ink-muted);">
                {{ data.overview.communities.active }} active, {{ data.overview.communities.members_total }} members
              </p>
            </div>
            <RouterLink to="/communities" class="aw-btn aw-btn-secondary aw-btn-sm">
              Open
            </RouterLink>
          </div>

          <div class="aw-sheet flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <p class="text-xs font-semibold" style="color: var(--ink-muted);">Recurring templates</p>
              <p class="font-display mt-1 text-2xl font-bold tabular-nums">
                {{ data.overview.recurring_schedules.total }}
              </p>
              <p class="text-xs" style="color: var(--ink-muted);">
                {{ data.overview.recurring_schedules.active }} active, {{ data.overview.recurring_schedules.inactive }} inactive
              </p>
            </div>
            <RouterLink to="/recurring-schedules" class="aw-btn aw-btn-secondary aw-btn-sm">
              Open
            </RouterLink>
          </div>

          <div class="aw-sheet flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <p class="text-xs font-semibold" style="color: var(--ink-muted);">Events</p>
              <p class="font-display mt-1 text-2xl font-bold tabular-nums">
                {{ data.overview.events.total }}
              </p>
              <p class="text-xs" style="color: var(--ink-muted);">
                {{ data.overview.events.published }} published, {{ data.overview.events.draft }} draft
              </p>
            </div>
            <RouterLink to="/events" class="aw-btn aw-btn-secondary aw-btn-sm">
              Open
            </RouterLink>
          </div>
        </div>
      </section>

      <!-- Community breakdown table -->
      <section class="aw-sheet overflow-hidden" aria-labelledby="breakdown-heading">
        <div
          class="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4"
          style="border-color: var(--border);"
        >
          <div>
            <h2 id="breakdown-heading" class="font-display text-base font-semibold">
              Breakdown by community
            </h2>
            <p class="text-sm" style="color: var(--ink-muted);">
              Activity counts across the communities you manage.
            </p>
          </div>
          <RouterLink to="/communities" class="text-sm font-semibold underline underline-offset-4">
            View all communities
          </RouterLink>
        </div>

        <StateBox
          v-if="data.community_breakdown.length === 0"
          kind="empty"
          title="No communities assigned yet"
          description="Create your first community (as an Owner) or ask an Owner to add you to a community roster."
        />

        <div v-else class="w-full overflow-x-auto">
          <table class="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr
                class="border-b text-xs font-semibold"
                style="border-color: var(--border); background-color: var(--surface-muted); color: var(--ink-muted);"
              >
                <th class="px-5 py-3">Community</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3 text-right">Members</th>
                <th class="px-4 py-3 text-right">Schedules</th>
                <th class="px-4 py-3 text-right">Recurring</th>
                <th class="px-4 py-3 text-right">Events</th>
                <th class="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in data.community_breakdown"
                :key="row.id"
                class="border-b last:border-0"
                style="border-color: var(--border);"
              >
                <td class="px-5 py-3.5 font-semibold">
                  <RouterLink :to="`/communities/${row.id}`" class="hover:underline underline-offset-4">
                    {{ row.name }}
                  </RouterLink>
                </td>
                <td class="px-4 py-3.5">
                  <span
                    class="aw-badge"
                    :class="row.is_archived ? 'aw-badge-neutral' : 'aw-badge-success'"
                  >
                    {{ row.is_archived ? 'Archived' : 'Active' }}
                  </span>
                </td>
                <td class="px-4 py-3.5 text-right tabular-nums">{{ row.members_count }}</td>
                <td class="px-4 py-3.5 text-right tabular-nums">{{ row.running_schedules_count }}</td>
                <td class="px-4 py-3.5 text-right tabular-nums">{{ row.recurring_schedules_count }}</td>
                <td class="px-4 py-3.5 text-right tabular-nums">{{ row.events_count }}</td>
                <td class="px-5 py-3.5 text-right">
                  <RouterLink
                    :to="`/communities/${row.id}`"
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
    </template>
  </AppShell>
</template>
