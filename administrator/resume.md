# Awurawurun — Project Handover

**Last reviewed:** 2026-12-17 (Mobile API Foundation & Community Discovery implemented and automated-verified)  
**Repository directory:** `administrator` (Laravel project root; Git root at parent `/Users/mymac/Dev/Awurun`, active branch `administrator`)  
**Purpose:** Primary handover for the current checkout. Read this file, `test.md`, and `docs/mobile-api-contract.md` before continuing.

## 1. Product and project overview

Awurawurun is a running-community platform. Community Owners and Admins manage community operations in this administrator web app. Runners are intended to use a future React Native + TypeScript mobile app. The Laravel backend exposes a versioned API for that future client.

The planned business flow is to create communities, organize recurring and one-time runs, then add event registration, attendance, activity integrations, and engagement features. In this checkout the foundation, role authorization, schedule management, and recurring schedule generation are present. Community CRUD (Phase 2.2) is reported as completed and manually verified by the developer, but its implementation is not present in the checkout reviewed here; see the milestone status and limitation below.

The React Native application, event registration, attendance, Strava, GPS tracking, leaderboard, and analytics are not implemented. Event authoring and lifecycle management are available in the administrator web app.

## 2. Technology stack and architecture

- **Backend:** PHP `^8.3`, Laravel `^13.17`.
- **Database:** MySQL for local/production use. Automated feature tests use in-memory SQLite through `phpunit.xml`.
- **Web authentication:** Laravel Fortify sessions, email verification, password resets, two-factor authentication, recovery codes, and passkeys.
- **API authentication:** Laravel Sanctum `^4.5` personal access tokens.
- **Web frontend:** React `^19.2`, TypeScript, Inertia.js `^3`, Tailwind CSS `^4`.
- **Frontend tooling:** Vite Plus (`vp`), Laravel Vite and Wayfinder plugins, npm.
- **Quality tools:** PHPUnit, Pint, Larastan/PHPStan, `vp check`, TypeScript compiler.
- **Backend organization:** Laravel modular monolith with controllers, Form Requests, Eloquent models, policies, services, and API Resources.
- **API prefix:** `/api/v1`.

Architectural decisions:

1. Fortify handles administrator browser sessions. Sanctum handles mobile bearer tokens; neither replaces the other.
2. Super Admin is global (`users.is_super_admin`). Owner/Admin/Member are roles on a user’s community membership.
3. Community data is scoped in backend authorization and query construction. Frontend navigation is supplementary.
4. Recurring templates are not activities. Each generated date creates an independent `running_schedules` row.
5. Recurrence generation is idempotent, backed by a unique template/date constraint, triggered by template changes and by a daily Laravel scheduled command.

## 3. Overall implementation status

| Phase       | Scope                                                    | Actual status in this checkout                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 1     | Administrator foundation and authentication              | Implemented. Automated regression tests pass. Developer-reported browser verification; not repeated in this task.                                                                                                                                                                                                                                                                                              |
| Phase 2.0   | Sanctum mobile API foundation & Community Discovery      | **Implemented & automated-verified (2026-12-17).** 9 endpoints under `/api/v1`: login, logout, `/me` (enriched active membership context), `GET /api/v1/communities`, `GET /api/v1/communities/{community}`, plus 4 schedule/recurring read endpoints. Consistent archived-community `404` handling after `403` auth. Contract in `docs/mobile-api-contract.md`; Insomnia guide in `test.md` §G (**NOT RUN**). |
| Phase 2.1   | Role and Authorization Foundation                        | Implemented: global flag, community memberships, policies/service safeguards, dashboard gate. Automated authorization tests pass. Developer reports manual verification.                                                                                                                                                                                                                                       |
| Phase 2.2   | Community Management                                     | **Implemented in this checkout (2026-12-17).** Community CRUD, archive/restore, safe history-preserving delete, member add/role-change/remove/search/pagination, policies/services, Inertia UI pages, and 9 feature tests (203 assertions) pass. Additive migration verified up/down on disposable SQLite & MySQL 9.6.0 and applied to local `awurawurun` (`[6] Ran`). Manual browser QA **NOT RUN**.          |
| Phase 2.3   | Running Schedule & Recurring Schedule Management         | Implemented in this checkout. Automated tests and listed quality checks pass. Browser, Insomnia, and MySQL migration verification **NOT RUN/BLOCKED**.                                                                                                                                                                                                                                                         |
| Phase 2.4.0 | Event Management database/model/authorization foundation | Implemented in this checkout. SQLite migration and automated tests pass. Developer reports all existing MySQL migrations are applied; agent-side MySQL access is blocked.                                                                                                                                                                                                                                      |
| Phase 2.4.1 | Event authoring, publication lifecycle, poster handling  | Implemented. Full Laravel suite and quality checks pass on SQLite/local tooling. Limited browser spot-check passed; full workflow/theme/responsive checks remain not run. Developer reports MySQL is current.                                                                                                                                                                                                  |
| Phase 2.5.0 | Registration & Attendance database/backend foundation    | Repository audit and design proposal documented; **implementation pending explicit approval**. No schema or application code added.                                                                                                                                                                                                                                                                            |
| Phase 2.5.1 | Registration and attendance workflows                    | Not implemented.                                                                                                                                                                                                                                                                                                                                                                                               |
| Phase 2.6   | Dashboard Overview & Analytics                           | **Partial (live overview totals implemented 2026-12-17).** `/dashboard` now displays scoped live totals (Communities, Running Schedules, Recurring Schedules, Events) and a per-community breakdown table via `DashboardController`. Attendance/activity analytics remain unimplemented.                                                                                                                       |
| Phase 3     | Strava & Activity Integration                            | Not implemented.                                                                                                                                                                                                                                                                                                                                                                                               |
| Phase 4     | GPS, Leaderboard & Engagement                            | Not implemented.                                                                                                                                                                                                                                                                                                                                                                                               |

The Phase 2.2 discrepancy is material: the current code has the Phase 2.1 `Community` model and membership authorization foundation, which Phase 2.3 reuses. No Phase 2.2 management implementation was available to inspect or include in regression tests. The checkout directory also has no Git metadata, so a Git diff/uncommitted-change inventory could not be produced.

## 4. Authentication and authorization

### Fortify web authentication

Fortify supplies registration, login/logout, email verification, password reset/confirmation, two-factor challenges/recovery codes, and passkey login/management. Inertia renders the pages. Email verification is still enabled for web dashboard access. Local mail behavior depends on `.env`; the documented sample uses `MAIL_MAILER=log`.

Dashboard, schedules, and settings routes require an authenticated user. Dashboard/schedule routes additionally require verified email and `can:access-dashboard`; guests are redirected to login, unverified users to verification, and verified users lacking Super Admin or Owner/Admin access receive `403`.

### Sanctum API authentication

Mobile login validates `email`, `password`, and `device_name`; Sanctum stores a token hash and returns the plaintext token once. Logout revokes only the current token. `/api/v1/me` returns safe identity and role context. Mobile login does not require verified email.

Existing authentication endpoints:

| Method | Endpoint              | Authentication                              | Behavior                                                                      |
| ------ | --------------------- | ------------------------------------------- | ----------------------------------------------------------------------------- |
| `POST` | `/api/v1/auth/login`  | None; five attempts per email/IP per minute | Issues token. Invalid credentials `401`; validation `422`; throttled `429`.   |
| `POST` | `/api/v1/auth/logout` | Sanctum bearer token                        | Revokes current token; success `200`; unauthenticated `401`.                  |
| `GET`  | `/api/v1/me`          | Sanctum bearer token                        | Safe profile and authorization context; success `200`; unauthenticated `401`. |

### Roles and schedule permissions

- **Super Admin:** global platform-wide community authority scoped explicitly in `CommunityPolicy::before()` (plus `User::canAccessAdminDashboard()` and `ScheduleCommunityScope`). Global `Gate::before` was removed from `AppServiceProvider` on 2026-12-17 so Super Admin cannot bypass entity-state/lifecycle rules or unrelated future gates.
- **Owner:** schedule actions within their community; cannot access other communities without Super Admin status.
- **Admin:** same schedule permissions as Owner within assigned communities; schedule module does not modify membership/ownership roles.
- **Member:** no administrator schedule pages or write actions. Sanctum API can read schedules in communities where the member belongs; recurring-template reads expose active templates only.
- **Unassigned:** no dashboard/schedule access.

Phase 2.4.0 adds `EventPolicy`; Phase 2.4.1 uses it for event routes and service actions. As of the 2026-12-17 security fix, `EventPolicy` and `RunningSchedulePolicy` enforce role/community authorization only (delegating to `CommunityPolicy::view`), while entity-state and lifecycle restrictions live in model predicates (`Event::canBe*()`, `RunningSchedule::canBe*()`) and domain services (`EventService`, `RunningScheduleService`), with controllers returning controlled validation errors instead of uncaught `DomainException` HTTP 500 responses. Updates are limited to Draft/Published events (and Scheduled running schedules), deletion to Draft events (and future one-time Scheduled running schedules), publishing to Draft (repeat publish preserves the first timestamp), and cancel/complete to Published events (or Scheduled running schedules). Cancelled/Completed records are read-only for all roles including Super Admin.

| Schedule capability                                | Super Admin                     | Owner (own community)              | Admin (own community)              | Member                     |
| -------------------------------------------------- | ------------------------------- | ---------------------------------- | ---------------------------------- | -------------------------- |
| Web list/details/history                           | All communities                 | Yes                                | Yes                                | No                         |
| Create/edit/cancel one-time schedule               | All                             | Yes                                | Yes                                | No                         |
| Delete a schedule                                  | Future scheduled one-time only  | Same                               | Same                               | No                         |
| Create/edit/activate/deactivate recurring template | All                             | Yes                                | Yes                                | No                         |
| Edit/cancel a generated occurrence                 | All; scheduled occurrences only | Own community                      | Own community                      | No                         |
| Read schedule API                                  | All communities                 | Own community                      | Own community                      | Own memberships only       |
| Read recurring-template API                        | All, active and inactive        | Own community, active and inactive | Own community, active and inactive | Own community, active only |

| Event capability                        | Super Admin | Owner (own community) | Admin (own community) | Member |
| --------------------------------------- | ----------- | --------------------- | --------------------- | ------ |
| List/view events                        | Global      | Allowed               | Allowed               | Denied |
| Create and edit Draft/Published events  | Global      | Allowed               | Allowed               | Denied |
| Publish Draft / cancel or complete live | Global      | Allowed               | Allowed               | Denied |
| Delete Draft                            | Global      | Allowed               | Allowed               | Denied |
| Edit/delete Cancelled or Completed      | Denied      | Denied                | Denied                | Denied |

### Phase 2.4.1 event authoring and lifecycle

- Event pages are server-rendered through Inertia. The Events sidebar entry is present in both responsive navigation components for dashboard users; backend policies remain authoritative.
- The listing supports title, community, status, and event start-date filters with pagination. Owners/Admins see only their communities; Super Admin sees all communities.
- Create is an index-page modal; edit is a shared standalone form. Both support poster preview/replacement, date/time and optional registration dates, location, capacity, and timezone-aware local values.
- Local datetime strings are converted to UTC using the selected IANA timezone. Display converts stored instants back to that event timezone. Invalid timezones and nonexistent DST wall times are rejected.
- New events are Draft. Slugs are generated from title and uniquified within the selected community. Status is excluded from regular form updates.
- Lifecycle transitions: Draft → Published; Published → Cancelled or Completed. Draft may be deleted. Published may be edited, including poster replacement; it cannot lose its poster. Cancelled/Completed are retained and read-only through this workflow. First `published_at` is preserved on repeat publish (the action is idempotent for an already Published event).
- Publication requires a present supported image poster (JPEG/PNG/WebP) and valid required event data. Poster files are stored with generated names on the private `local` disk, and only the relative path is persisted. A policy-protected route streams an existing poster; missing files render gracefully without a preview.
- Poster replacement stores the new file before updating the row, deletes the former file after a successful update, and removes the new file if the database update fails. Draft deletion removes its poster after deleting the event. Cancelled/Completed events retain poster files.
- `Event::scopeActivePublic()` is a future-consumer query scope for published/cancelled events whose end time is in the future. No public/mobile event route is implemented.

**Phase 2.4.1 file changes:** Added `EventController`, `EventService`, event Form Requests, the `resources/js/pages/events/` listing/shared form/edit/detail pages, and `tests/Feature/EventManagementTest.php`. Updated `Event`, `EventPolicy`, `routes/web.php`, and both responsive navigation components (`app-sidebar.tsx`, `app-header.tsx`). No migration or API contract changed. The 19 event tests and complete 106-test suite passed. A limited browser spot-check was performed on 2026-12-14; full lifecycle, upload, theme, responsive, and accessibility verification remains outstanding. MySQL migration status remains blocked as recorded below.

Authorization is in `RunningSchedulePolicy`, `RecurringSchedulePolicy`, `CommunityPolicy`, the `access-dashboard` Gate, and `ScheduleCommunityScope`. API reads additionally authorize `CommunityPolicy::viewMobile`. Schedule query filters are constrained to the current user’s Owner/Admin communities; Super Admin receives the full community set.

## 5. Database architecture

### Existing role/auth tables

- `users`: unique email, verification/password/session fields, indexed `is_super_admin`, and Fortify two-factor columns.
- `communities`: currently minimal `id`, `name`, timestamps.
- `community_memberships`: community/user foreign keys, enum role (`owner`, `admin`, `member`), unique `(community_id, user_id)`, lookup indexes, cascading delete behavior.
- `personal_access_tokens`: Sanctum polymorphic token records with unique token hash.
- Laravel support tables: `sessions`, `password_reset_tokens`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, and `passkeys`.

### Phase 2.3 schedule tables

`recurring_schedules` stores a reusable template: community, title/description, local start time, optional duration/location/coordinates/distance/difficulty, recurrence frequency, JSON ISO weekdays for weekly rules, month day for monthly rules, start/end dates, IANA timezone, active flag, creator, timestamps. Index: `(community_id, is_active, starts_on)`.

`running_schedules` stores real one-time or generated activities: community, nullable recurring-template reference, title/description snapshot, local `schedule_date`, UTC `starts_at`, timezone, optional duration/location/coordinates/distance/difficulty, status (`scheduled`, `cancelled`, `completed`), creator, timestamps. Indexes support community/date/status and community/start-time queries. Unique `(recurring_schedule_id, schedule_date)` prevents duplicate generated occurrences; multiple one-time schedules may share a date because their template reference is null.

### Phase 2.4.0 event table

`events` is a separate event domain table with community, title, community-scoped slug, optional long description and poster path, venue name/address, optional decimal coordinates, start/end UTC timestamps, required IANA timezone, optional registration period and capacity, lifecycle status (`draft`, `published`, `cancelled`, `completed`), first publication timestamp, nullable creator, and timestamps. The composite unique key `(community_id, slug)` permits the same slug in different communities. Indexes cover `(community_id, status, starts_at)` and `(community_id, starts_at)` queries. Community deletion is restricted while events exist; deleting the creator sets `created_by` to null. Events have no soft-delete column and no payment fields.

The model casts lifecycle status to `EventStatus`, event/registration/publication timestamps to immutable datetimes, and coordinates to seven decimal places. `Community::events()` and `User::createdEvents()` provide the inverse relationships. Phase 2.4.1 requests/services convert selected-timezone local date/time values to UTC and enforce time ordering, positive capacity, and poster readiness before publication. The schema itself does not enforce those cross-field rules.

Community deletion is restricted when schedule records exist. Template deletion is restricted when occurrences reference it. Creator deletion sets the creator reference to null, preserving the schedule. No soft deletion is used. Safe deletion is limited to future, scheduled, one-time schedules; recurring occurrences and history are retained.

```mermaid
erDiagram
    COMMUNITIES ||--o{ RECURRING_SCHEDULES : owns
    COMMUNITIES ||--o{ RUNNING_SCHEDULES : owns
    COMMUNITIES ||--o{ EVENTS : owns
    RECURRING_SCHEDULES ||--o{ RUNNING_SCHEDULES : generates
    USERS ||--o{ RECURRING_SCHEDULES : creates
    USERS ||--o{ RUNNING_SCHEDULES : creates
    USERS ||--o{ EVENTS : creates
    COMMUNITIES {
        bigint id PK
        string name
    }
    RECURRING_SCHEDULES {
        bigint id PK
        bigint community_id FK
        string frequency
        json weekdays
        date starts_on
        date ends_on
        string timezone
        boolean is_active
    }
    RUNNING_SCHEDULES {
        bigint id PK
        bigint community_id FK
        bigint recurring_schedule_id FK "nullable"
        date schedule_date
        datetime starts_at "UTC"
        string status
    }
    EVENTS {
        bigint id PK
        bigint community_id FK
        bigint created_by FK "nullable"
        string slug
        timestamp starts_at "UTC"
        timestamp ends_at "UTC"
        string timezone
        string status
    }
    USERS {
        bigint id PK
        string email UK
    }
```

### Migration history

- `0001_01_01_000000_create_users_table.php`: users, password reset tokens, sessions.
- `0001_01_01_000001_create_cache_table.php`: cache and cache locks.
- `0001_01_01_000002_create_jobs_table.php`: queue tables.
- `2024_01_01_000000_create_passkeys_table.php`: passkey credentials.
- `2025_08_14_170933_add_two_factor_columns_to_users_table.php`: Fortify two-factor fields.
- `2026_12_12_000000_create_personal_access_tokens_table.php`: Sanctum tokens.
- `2026_12_12_130000_add_is_super_admin_to_users_table.php`: global Super Admin flag.
- `2026_12_12_130100_create_communities_table.php`: minimal community table.
- `2026_12_12_130200_create_community_memberships_table.php`: community roles and constraints.
- `2026_12_12_140000_create_recurring_schedules_table.php`: recurring templates.
- `2026_12_12_140100_create_running_schedules_table.php`: one-time and generated activities.
- `2026_12_14_000000_create_events_table.php`: Phase 2.4.0 event foundation, composite community/slug uniqueness, lookup indexes, restricted community deletion, and nullable creator reference.

The full migration chain, including `events`, was applied to a disposable SQLite file on 2026-12-14 and the file was removed. The agent-side `php artisan migrate:status` connection to MySQL at `127.0.0.1:3306` was blocked. The developer then supplied local terminal output showing every existing migration through `2026_12_14_000000_create_events_table` as `Ran`, followed by `php artisan migrate` reporting `Nothing to migrate`. This confirms the developer's configured database is current for the existing schema; no Phase 2.5.0 migration exists yet. The agent has not independently queried that MySQL instance.

## 6. Phase 2.3 functionality and behavior

### One-time schedules

- Create, list, view, and edit a schedule with title, description, local date/time, timezone, estimated duration, meeting point, optional coordinates/distance/difficulty.
- Status is `scheduled`, `cancelled`, or `completed`. Scheduled activities can be cancelled or marked completed. Cancelled/completed schedules remain visible as history and cannot be edited.
- A future scheduled one-time activity may be permanently deleted after confirmation. Past, cancelled, completed, and recurring-generated activities cannot be deleted.
- Index supports title search, community, date range, status, upcoming/past/all filters, and pagination.

### Recurring templates and occurrences

- Templates support daily, weekly selected ISO weekdays (Monday=1 through Sunday=7), and monthly day-of-month rules. Monthly occurrences are skipped in months without the chosen day (for example, day 31 does not roll into March from February).
- Each occurrence is an ordinary `running_schedules` row with copied template fields and a `recurring_schedule_id`. Its local schedule date is the unique occurrence identity; start time is stored as UTC plus the IANA timezone used to render local time.
- Creating or activating a template generates eligible occurrences for the configured next 30 calendar dates (`SCHEDULE_GENERATION_HORIZON_DAYS`, default `30`). Repeated generation inserts only missing rows.
- `schedules:generate-occurrences` is scheduled daily at 00:05 and uses `withoutOverlapping`. Run the Laravel scheduler in production/CI via the platform cron (`schedule:run` each minute); for local development use `php artisan schedule:work` or manually run the generation command.
- If the scheduler is down, no generation occurs until the command runs again. On recovery it fills the horizon from the current local date; missed past dates are not backfilled.
- Editing a template affects only dates that have not yet generated. Existing generated rows—including future, completed, cancelled, and individually edited rows—remain unchanged. Deactivating a template stops future generation but preserves all existing rows. Reactivation fills only missing dates.
- A generated occurrence can be edited while still scheduled or cancelled independently. Its schedule date is fixed to preserve unique occurrence identity. Editing/cancelling it does not change the template or sibling occurrences.

## 7. Dashboard and source code map

### Pages and navigation

- `/dashboard`: access summary and existing dashboard shell.
- `/schedules`: scoped schedule list and create dialog, detail, edit, cancel, complete, safe delete. The existing `/schedules/create` page remains available for direct navigation. Creating from the list uses the same form and endpoint; successful submission returns to the refreshed list and uses the existing flash toast.
- Schedule detail groups timing, meeting, and activity information; highlights date/time; shows semantic status and recurring-occurrence badges; and links to the recurring template when applicable. Existing status and safe-delete conditions for Edit, Cancel, Complete, and Delete are unchanged.
- `/recurring-schedules`: scoped template list with title/community/status/frequency filters and descriptive recurrence patterns. Create opens a dialog; detail includes an inline Edit dialog, recurrence overview, activity details, active status, and existing generated occurrence links. The standalone `/recurring-schedules/create` and `/recurring-schedules/{id}/edit` routes remain available.
- Recurring schedule create and edit dialogs reuse one form with basic information, schedule configuration, daily/weekly/monthly selection, recurrence period, inline validation, scrollable content, and a fixed footer. Deactivation requires confirmation. Creating returns to the refreshed template list with the existing success toast.
- Recurrence labels are shared by list and detail: `Every day`, selected weekday names, and monthly ordinal dates. Monthly details explain that nonexistent calendar dates are skipped. Template edits are described as applying to not-yet-generated dates only.
- Sidebar and desktop/mobile header show Running Schedules and Recurring Schedules for users who pass the dashboard gate.
- Sidebar and desktop/mobile header also show Events. `/events` provides the event listing and create dialog; `/events/{event}` provides details and valid lifecycle actions; `/events/{event}/edit` edits eligible events.
- Schedule creation dialog uses the existing Radix dialog and shared form, supports Escape/outside close while idle, remains open with validation feedback, and blocks dismissal while the request is processing. Form fields scroll independently from its actions. Schedule pages use existing theme tokens and adapt to the selected light/dark appearance.
- Phase 2.2 Community CRUD/member pages are absent in this checkout. Super Admin selects a community in the schedule form; Owner/Admin choices are limited to their assigned communities.

### Important paths

- **Routes:** `routes/web.php`, `routes/api.php`, `routes/console.php`, `routes/settings.php`.
- **Models:** `app/Models/User.php`, `Community.php`, `CommunityMembership.php`, `RunningSchedule.php`, `RecurringSchedule.php`, `Event.php`.
- **Enums:** `app/Enums/CommunityRole.php`, `RunningScheduleStatus.php`, `RecurrenceFrequency.php`, `EventStatus.php`.
- **Policies:** `app/Policies/CommunityPolicy.php`, `RunningSchedulePolicy.php`, `RecurringSchedulePolicy.php`, `EventPolicy.php`.
- **Services:** `app/Services/CommunityMembershipService.php`, `ScheduleCommunityScope.php`, `RunningScheduleService.php`, `RecurringScheduleService.php`, `OccurrenceGenerationService.php`.
- **Command/config:** `app/Console/Commands/GenerateScheduleOccurrences.php`, `config/schedules.php`.
- **Web controllers:** `app/Http/Controllers/RunningScheduleController.php`, `RecurringScheduleController.php`.
- **Event controller/service/requests:** `app/Http/Controllers/EventController.php`, `app/Services/EventService.php`, `app/Http/Requests/Event*Request.php`, `StoreEventRequest.php`, `UpdateEventRequest.php`.
- **Requests:** `app/Http/Requests/*Schedule*Request.php`, `StoreRunningScheduleRequest.php`, `UpdateRunningScheduleRequest.php`, `ToggleRecurringScheduleRequest.php`.
- **API controllers/resources:** `app/Http/Controllers/Api/V1/CommunityScheduleController.php`, `CommunityRecurringScheduleController.php`, `app/Http/Resources/Api/V1/RunningScheduleResource.php`, `RecurringScheduleResource.php`.
- **Pages:** `resources/js/pages/schedules/`, `resources/js/pages/recurring-schedules/`, `resources/js/pages/events/` (`index`, shared form, edit, detail).
- **Recurrence display helper:** `resources/js/pages/recurring-schedules/recurrence-pattern.ts`.
- **Navigation:** `resources/js/components/app-sidebar.tsx`, `app-header.tsx`.
- **Migrations:** `database/migrations/2026_12_12_140000_create_recurring_schedules_table.php`, `2026_12_12_140100_create_running_schedules_table.php`, `2026_12_14_000000_create_events_table.php`.
- **Tests:** `tests/Feature/ScheduleManagementTest.php`, `tests/Feature/EventFoundationTest.php`, plus existing auth/API/authorization/settings tests in `tests/Feature/`.
- **Demo seeder:** `database/seeders/RoleDemoSeeder.php` (Owner/Admin only; no Super Admin or Member).
- **Manual guide:** `test.md`.

## 8. Actual web and API routes

All schedule web routes are under `auth`, `verified`, and `can:access-dashboard`. Controller policies and community scope checks provide additional authorization.

| Method   | Web path                                          | Action                                                                       |
| -------- | ------------------------------------------------- | ---------------------------------------------------------------------------- |
| `GET`    | `/schedules`                                      | Search/filter/paginated activity list.                                       |
| `GET`    | `/schedules/create`                               | One-time activity form.                                                      |
| `POST`   | `/schedules`                                      | Create one-time activity.                                                    |
| `GET`    | `/schedules/{schedule}`                           | View activity/history.                                                       |
| `GET`    | `/schedules/{schedule}/edit`                      | Edit a scheduled activity.                                                   |
| `PUT`    | `/schedules/{schedule}`                           | Update activity fields.                                                      |
| `PATCH`  | `/schedules/{schedule}/cancel`                    | Cancel scheduled activity.                                                   |
| `PATCH`  | `/schedules/{schedule}/complete`                  | Mark scheduled activity completed.                                           |
| `DELETE` | `/schedules/{schedule}`                           | Delete only a future, scheduled, one-time activity.                          |
| `GET`    | `/recurring-schedules`                            | Template list with community/title/status/frequency filters and pagination.  |
| `GET`    | `/recurring-schedules/create`                     | Template form.                                                               |
| `POST`   | `/recurring-schedules`                            | Create template and initial occurrences.                                     |
| `GET`    | `/recurring-schedules/{recurringSchedule}`        | Template details and paginated generated activities.                         |
| `GET`    | `/recurring-schedules/{recurringSchedule}/edit`   | Edit template form.                                                          |
| `PUT`    | `/recurring-schedules/{recurringSchedule}`        | Update recurrence rule/template. Existing occurrences remain unchanged.      |
| `PATCH`  | `/recurring-schedules/{recurringSchedule}/active` | Activate/deactivate; activation fills missing horizon dates.                 |
| `GET`    | `/events`                                         | Filtered and paginated, community-scoped event list.                         |
| `POST`   | `/events`                                         | Create a Draft event; accepts multipart form data including optional poster. |
| `GET`    | `/events/{event}`                                 | Event details and permitted lifecycle actions.                               |
| `GET`    | `/events/{event}/edit`                            | Edit eligible Draft/Published event.                                         |
| `PUT`    | `/events/{event}`                                 | Update eligible event fields/poster; status is not request-editable.         |
| `DELETE` | `/events/{event}`                                 | Delete Draft and clean up its poster.                                        |
| `PATCH`  | `/events/{event}/publish`                         | Publish Draft after readiness checks; repeat publish preserves timestamp.    |
| `PATCH`  | `/events/{event}/cancel`                          | Cancel Published event while retaining poster/data.                          |
| `PATCH`  | `/events/{event}/complete`                        | Mark Published event complete, retaining poster/data.                        |
| `GET`    | `/events/{event}/poster`                          | Policy-protected private poster stream; missing file returns `404`.          |

Sanctum API read endpoints (no schedule write endpoints are implemented):

| Method | Endpoint                                                                  | Authentication / access                            | Query/body and response                                                                                                                         |
| ------ | ------------------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/api/v1/communities/{community}/schedules`                               | Sanctum token; community membership or Super Admin | Optional `from`, `to`, `status`, `period`, `search`, `page`; paginated schedule resources. Member access is read-only and scoped to membership. |
| `GET`  | `/api/v1/communities/{community}/schedules/{schedule}`                    | Same; schedule must belong to path community       | No body; schedule resource. Foreign schedule ID under a valid community returns `404`.                                                          |
| `GET`  | `/api/v1/communities/{community}/recurring-schedules`                     | Same; Member sees active templates only            | Optional `active`, `search`, `page`; paginated template resources.                                                                              |
| `GET`  | `/api/v1/communities/{community}/recurring-schedules/{recurringSchedule}` | Same; Member cannot view inactive template         | No body; template resource.                                                                                                                     |

API reads return `200`. API errors use `{ "success": false, "message": "...", "errors": null }` (validation uses field errors): unauthenticated `401`, forbidden cross-community access `403`, missing/mismatched resource `404`, unsupported methods `405`, and invalid filters `422`.

Fortify also registers login/register, password reset/confirmation, email verification, two-factor, and passkey routes. Profile/security/appearance routes are in `routes/settings.php`. The current checkout has no `/communities` CRUD route group despite the Phase 2.2 completion claim.

Event routes require the existing `auth`, `verified`, and `can:access-dashboard` middleware, then apply EventPolicy/community scope checks. There are no event API endpoints. The private poster route does not expose the filesystem path.

## 9. Testing and verification results

**Recorded verification date:** 2026-12-14. Phase 2.4.0 results below are historical. Phase 2.4.1 was verified on this date; current results follow.

### Phase 2.4.1 verification

| Check                                        | Status      | Actual result                                                                                                                                                                                    |
| -------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Event management feature tests               | **PASS**    | `tests/Feature/EventManagementTest.php`: 19 tests, 105 assertions.                                                                                                                               |
| Full Laravel suite                           | **PASS**    | `php artisan test --compact`: 106 tests, 480 assertions.                                                                                                                                         |
| Pint                                         | **PASS**    | `vendor/bin/pint --test`.                                                                                                                                                                        |
| PHPStan                                      | **PASS**    | `vendor/bin/phpstan analyse --debug --memory-limit=1G`: 0 errors.                                                                                                                                |
| Frontend check                               | **PASS**    | `npm run check`: 88 files formatted; 79 files linted without warnings/errors.                                                                                                                    |
| TypeScript                                   | **PASS**    | `npm run types:check`.                                                                                                                                                                           |
| Production build                             | **PASS**    | `npm run build`; optional `fontaine` optimization warning only.                                                                                                                                  |
| Composer validation                          | **PASS**    | `composer validate --no-check-publish`.                                                                                                                                                          |
| Event route registration                     | **PASS**    | `php artisan route:list --path=events`: 10 web routes, no event API route.                                                                                                                       |
| MySQL migration status                       | **BLOCKED** | `127.0.0.1:3306` inaccessible (`Operation not permitted`); no MySQL migration run.                                                                                                               |
| Browser spot-check                           | **PASS**    | On 2026-12-14, list and community/status filters, existing event detail, poster preview, edit prepopulation, and native empty-form required prompt were observed. No data was submitted/changed. |
| Full browser lifecycle/theme/responsive test | **NOT RUN** | Successful create/update, upload, publication/cancel/completion, role matrix, light mode, mobile layout, and accessibility remain unverified.                                                    |

### Phase 2.4.0 verification (historical)

| Check                         | Status             | Actual result                                                                                                                                                                      |
| ----------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Event foundation tests        | **PASS**           | `php artisan test --compact tests/Feature/EventFoundationTest.php`: 8 tests, 47 assertions.                                                                                        |
| Full Laravel suite            | **PASS**           | `php artisan test --compact`: 87 tests, 375 assertions.                                                                                                                            |
| Migration chain               | **PASS**           | `DB_CONNECTION=sqlite DB_DATABASE=/private/tmp/awurawurun-phase-240-verification.sqlite php artisan migrate --force`; all migrations applied, then the temporary file was removed. |
| Pint                          | **PASS**           | `vendor/bin/pint --test`.                                                                                                                                                          |
| PHPStan                       | **PASS**           | `vendor/bin/phpstan analyse --debug --memory-limit=1G`: 0 errors.                                                                                                                  |
| PHP syntax                    | **PASS**           | PHP lint over `app`, `database/migrations`, and `tests/Feature`; no syntax errors.                                                                                                 |
| Composer validation           | **PASS**           | `composer validate --no-check-publish`.                                                                                                                                            |
| MySQL migration status        | **BLOCKED**        | `php artisan migrate:status` cannot connect to `127.0.0.1:3306` (`Operation not permitted`); no MySQL changes were applied.                                                        |
| Frontend checks               | **NOT RUN**        | No frontend files changed in this backend-only milestone. Previous Phase 2.3 frontend results remain recorded historically.                                                        |
| Event browser/Insomnia checks | **NOT APPLICABLE** | Event UI, CRUD routes, and event API do not exist in Phase 2.4.0.                                                                                                                  |

Checks required by Phase 2.3:

| Check                    | Status                   | Result                                                                                                                                                                                                                 |
| ------------------------ | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Laravel tests            | **PASS**                 | `php artisan test --compact`: 79 tests passed, 328 assertions. Includes schedule authorization, generation, idempotency, template/occurrence isolation, API reads, frequency filtering, and existing regression tests. |
| Pint                     | **PASS**                 | `vendor/bin/pint --test`.                                                                                                                                                                                              |
| PHPStan                  | **PASS**                 | `vendor/bin/phpstan analyse --debug --memory-limit=1G`: 0 errors.                                                                                                                                                      |
| Frontend formatting/lint | **PASS**                 | `npm run check`: 84 files formatted; 75 files linted with no errors/warnings.                                                                                                                                          |
| TypeScript               | **PASS**                 | `npm run types:check`.                                                                                                                                                                                                 |
| Production build         | **PASS**                 | `npm run build`; optional `fontaine` optimized-font fallback warning only.                                                                                                                                             |
| Composer validation      | **PASS**                 | `composer validate --no-check-publish`.                                                                                                                                                                                |
| PHP syntax scan          | **PASS**                 | App, routes, migrations, and feature tests parsed by PHP.                                                                                                                                                              |
| Route registration       | **PASS**                 | `php artisan route:list` shows all schedule routes and only the documented four schedule API reads.                                                                                                                    |
| Scheduler registration   | **PASS with workaround** | `CACHE_STORE=array php artisan schedule:list` shows daily `schedules:generate-occurrences` at 00:05. Default `schedule:list` tried the configured MySQL cache lock and was blocked by local MySQL access.              |
| Disposable SQLite setup  | **PASS**                 | Applied migrations and seeded demo users in a temporary SQLite database; the file was removed after setup.                                                                                                             |
| MySQL migration status   | **BLOCKED**              | `php artisan migrate:status`: `SQLSTATE[HY000] [2002] Operation not permitted` connecting to `127.0.0.1:3306`. No MySQL migrations were run.                                                                           |
| Browser verification     | **BLOCKED**              | `php artisan serve --host=127.0.0.1 --port=8017` could not bind (`Operation not permitted`); no UI click-through was performed.                                                                                        |
| Browser workflows        | **NOT RUN**              | Must be completed by the developer.                                                                                                                                                                                    |
| Insomnia workflows       | **NOT RUN**              | Must be completed by the developer.                                                                                                                                                                                    |

Recurring UI manual checks for filters, pattern labels, create/edit dialogs, validation persistence, active toggles, themes, keyboard behavior, and mobile breakpoints are **NOT RUN**. Automated checks confirm the TypeScript compiles and production assets build; they do not replace browser verification. In this environment Laravel could not bind a local port (`Operation not permitted`).

## 10. Known limitations and decisions

- Phase 2.2 implementation is missing from this checkout despite the developer’s completion/manual-verification statement. Schedule management therefore reuses only the Phase 2.1 community schema and authorization foundation. No Phase 2.2 regression tests could be run.
- The agent environment cannot access the developer's MySQL server. The developer reports that all migrations currently in this checkout have been applied locally. For a future approved migration, check `.env` and `php artisan migrate:status`, then run `php artisan migrate` against the intended local database; never use `migrate:fresh` or `db:wipe`.
- The event schema does not enforce cross-field constraints such as event/registration time ordering, positive capacity, or poster readiness; Phase 2.4.1 enforces these in requests/services. Test coverage uses SQLite, so MySQL behavior is not verified yet.
- Poster streaming uses a policy-protected local private disk. Cloud/object storage configuration and production content-type behavior have not been manually verified. No public or mobile poster/event routes exist.
- Browser testing of event workflows, modal behavior, upload preview, dark/light themes, and responsive layouts remains outstanding.
- Browser and Insomnia tests are still outstanding. Automated SQLite tests do not verify MySQL-specific migration behavior or the user-facing flows.
- Scheduler execution requires the host scheduler/cron. The application does not run schedule generation while offline. Recovery fills forward from today and does not create missed past occurrences.
- Template updates intentionally leave all already-generated occurrences unchanged. A recurrence rule change can therefore leave old future instances on their prior dates until an admin edits/cancels those occurrences.
- Monthly recurrence skips dates absent from a month instead of rolling to the next month.
- Template date/time handling uses the stored IANA timezone; API `starts_at` is serialized as an ISO instant (UTC) and includes the timezone field for local rendering.
- Mobile API login does not require verified email; review this policy before release.
- The build warning about optional `fontaine` does not fail the build.
- No React Native UI, community CRUD in this checkout, event module, registration, attendance, payment, Strava, GPS, leaderboard, achievements, or analytics.

## 11. Roadmap and continuation

1. **Phase 2.5.0 — Registration & Attendance database/backend foundation:** audit and design proposal recorded below; implementation requires explicit approval.
2. **Phase 2.5.1 — Registration and attendance workflows.**
3. **Phase 2.6 — Dashboard Overview & Analytics.**
4. **Phase 3 — Strava & Activity Integration.**
5. **Phase 4 — GPS, Leaderboard, Achievements & Engagement.**

Phase 2.4.1 is implemented in the current checkout; MySQL migration verification and most manual browser checks remain outstanding. A browser spot-check of event listing/filters, create dialog validation, detail, and edit prepopulation was performed on 2026-12-14. Review the event workflows and resolve/confirm the missing Phase 2.2 source discrepancy before relying on community-management workflows. Phase 2.5.0 below is design-only; do not implement it until the developer explicitly approves the proposal. Registration, attendance, payment, and mobile event APIs remain unimplemented.

## 12. Phase 2.5.0 repository audit and design proposal (pending approval)

**Reviewed:** 2026-12-14. This section records a proposal only. No registration/attendance migration, model, service, route, or test has been implemented.

### Audit findings from the current source

- `events` already stores `registration_starts_at`, `registration_ends_at`, nullable `capacity`, and event lifecycle `status`. The web authoring layer converts configured event times to UTC and validates the optional registration window and positive capacity.
- `Event` has `community()` and `creator()` relations; `Community` has `events()`; `User` has `createdEvents()`. None has registration or attendance relations.
- `EventPolicy` delegates community access to `CommunityPolicy::view`. Owner/Admin access is scoped to their own community, Members are denied event management, and `Gate::before` grants Super Admin global access.
- `CommunityPolicy::viewMobile` recognizes any existing community membership; `community_memberships` has one row per `(community_id, user_id)` and roles `owner`, `admin`, or `member`. There is no membership active/deleted status column.
- The API currently has Sanctum authentication and schedule reads only. There are no event, registration, or attendance API routes/services.
- Existing event deletion is limited to Draft by policy/service; the event's community FK is restrictive and creator FK uses `nullOnDelete`. Existing application tests use in-memory SQLite. A read-only MySQL query from the agent environment failed with `Operation not permitted`; the developer then reported all current migrations as `Ran` and `php artisan migrate` as `Nothing to migrate`. The agent changed no database state.
- This checkout has no `.git` metadata, so Git status/diff and pre-existing uncommitted changes cannot be determined. Source files and documentation were inspected directly.

### Proposed additive schema (not yet implemented)

Use two new ordered migrations only; leave all existing migrations unchanged. Create `event_registrations` after the existing `events` migration, then `event_attendances` after registrations. Rollback drops attendances before registrations and never alters existing event/user/community rows.

`event_registrations` should store one row per registration attempt:

| Column           | Proposed definition                                                                        | Purpose                                                                                                     |
| ---------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `id`             | bigint primary key                                                                         | Identifies this attempt and anchors attendance.                                                             |
| `event_id`       | FK to `events`, `restrictOnDelete`                                                         | Retains event registration history and prevents event deletion.                                             |
| `user_id`        | nullable FK to `users`, `nullOnDelete`                                                     | Identifies the registering member while preserving history if an account is deleted.                        |
| `status`         | string (20), default `registered`; app enum `registered` / `cancelled`                     | Current state of this attempt.                                                                              |
| `registered_at`  | timestamp                                                                                  | Time of this attempt.                                                                                       |
| `cancelled_at`   | nullable timestamp                                                                         | Cancellation time for cancelled attempts.                                                                   |
| `active_user_id` | nullable stored generated column: `user_id` when `status = 'registered'`, otherwise `NULL` | Enables a database-enforced one-active-registration constraint while retaining multiple cancelled attempts. |
| timestamps       | Laravel timestamps                                                                         | Record creation/update.                                                                                     |

Constraints/indexes: unique `(event_id, active_user_id)`; index `(event_id, status)` for capacity counts; index `(user_id, status)` for a member's history. MySQL permits multiple `NULL` values in a unique key, so cancelled attempt rows can repeat while each non-null active user key remains unique. The generated-column expression must be verified on the supported MySQL version and the SQLite version used in tests before accepting the migration.

`event_attendances` should contain one row only after a successful check-in:

| Column                  | Proposed definition                                     | Purpose                                                                                           |
| ----------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `id`                    | bigint primary key                                      | Attendance record.                                                                                |
| `event_registration_id` | FK to `event_registrations`, `restrictOnDelete`, unique | Makes attendance one-to-one with a specific registration attempt and prevents duplicate check-in. |
| `checked_in_at`         | timestamp                                               | Check-in instant.                                                                                 |
| `checked_in_by`         | nullable FK to `users`, `nullOnDelete`                  | Administrator/Super Admin who performed check-in, retained when the account exists.               |
| timestamps              | Laravel timestamps                                      | Record creation/update.                                                                           |

No attendance row means not checked in; a row means checked in. This avoids storing a duplicate attendance boolean/status alongside the check-in record. Registration and attendance remain separate. Event, registration, and attendance history should not cascade-delete. User deletion anonymizes actor/member references by setting them null. No status check constraints are proposed initially; enums and request/service validation follow the existing app pattern, whose event lifecycle uses a PHP enum over a string column.

### Proposed relationships and authorization

- `Event hasMany EventRegistration`; `EventRegistration belongsTo Event`.
- `User hasMany EventRegistration`; registration attempt belongs to the registering user (nullable only after account deletion).
- `EventRegistration hasOne EventAttendance`; attendance belongs to one registration and optionally to the checking-in user.
- Avoid a duplicate direct `Community -> registrations` relation: obtain registrations through `Community -> events` so community ownership remains defined once.
- Registration eligibility should verify the user has a membership in the event's community. Recommendation: allow any current membership role (Owner/Admin/Member) to participate; require confirmation if registration is intended to be exclusive to role `member`.
- Check-in authorization should reuse the existing global Super Admin Gate and `EventPolicy`/community-view rules so only Super Admin or an Owner/Admin of that event's community can check in. Member and cross-community access remain denied. Add explicit `checkIn` policy ability when implementation is approved; do not create another role model.
- Do not add registration/attendance API or web routes in Phase 2.5.0. Keep policy/service behavior testable independently for this foundation milestone.

### Proposed business and concurrency behavior

Registration service operations must run in a transaction and lock the parent Event row with `lockForUpdate()`. Under that lock they should re-read status and the registration window, check for an existing active attempt, count `registered` attempts, enforce nullable capacity, then insert a new attempt. Every path that changes capacity (`cancel` and re-registration included) must lock that same event row. The unique active key remains the final defense against duplicate active registrations if another caller bypasses the service. If a unique conflict occurs, return the normal duplicate-registration outcome rather than a server error.

Eligibility proposal: event status must be `published`; if a registration start is set, current UTC time must not precede it; if an end is set, current UTC time must not follow it; null capacity is unlimited; otherwise active (`registered`) attempts must be below capacity. Registration boundaries are inclusive. No implicit event-start/end cutoff is added until product policy defines whether an event without a registration end closes at its start or end.

Membership is proposed as an eligibility check at registration time only. If membership is later removed, the registration history remains; whether it should also invalidate registration/check-in is unresolved.

Cancellation changes that attempt from `registered` to `cancelled` and stamps `cancelled_at`; it does not delete the row or attendance history. A subsequent eligible attempt inserts a new row. Check-in is allowed only for a currently `registered` attempt; insertion into `event_attendances` is atomic and the unique registration FK rejects a duplicate. A cancelled attempt cannot be checked in. Proposed event-state rule: allow check-in for Published or Completed events, deny it for Cancelled or Draft events. Event-time window restrictions are not specified; default proposal imposes no time window.

MySQL/InnoDB parent-row locking serializes registration capacity checks per event when every write path follows the service. SQLite ignores `FOR UPDATE`, so ordinary feature tests only prove sequential rules. A MySQL concurrency integration test is needed to substantiate overbooking protection; it is blocked until a reachable disposable MySQL test database is available. Never point concurrency tests at a shared/production database.

### Approaches considered

1. **One mutable registration row per member/event:** simplest unique key, but re-registration overwrites the cancelled attempt and cannot preserve every cancellation cycle. Not recommended.
2. **One row per attempt plus a generated nullable active-user key:** preserves complete attempt history and lets MySQL enforce only one active attempt. Recommended; requires generated-column support verification on MySQL and SQLite.
3. **Separate active-registration reservation table plus attempt history:** portable and explicit, but adds a synchronization table and transaction paths. Use only if generated-column support is inadequate on the supported databases.

### Test plan and unresolved decisions

Planned automated tests: migrations up/down on disposable SQLite and MySQL; model inverse relationships; valid/invalid event and membership associations; active unique constraint; multiple cancelled attempts plus re-registration; event deletion restriction and user-reference nulling; registration eligibility by published status and optional window; unlimited and full capacity; cancellation restoring capacity; attendance only for active registration; unique check-in; Member denied check-in; Owner/Admin same-community check-in; cross-community denial; Super Admin global check-in. Concurrency needs a separate MySQL process-level test, not a sequential SQLite assertion.

Open product decisions before implementation:

1. Should registration require the community role `member` specifically, or may Owners/Admins also register as participants? Recommended default: any community membership may participate.
2. If no registration end is configured, should registration close at event start or event end? Recommended default for the design above: no implicit cutoff beyond any explicitly configured registration bound, pending confirmation.
3. Should check-in be allowed only during the event window, or can administrators record attendance later? Recommended default: no timing restriction; require a registered attempt and authorized actor.
4. Generated nullable key needs verification against the project's supported MySQL and SQLite versions. If unsupported, use the reservation-table alternative before migration approval.
5. If a member is removed from a community after registering, should registration remain valid for event-day check-in? Proposed default: retain it and permit check-in unless an administrator cancels it.
6. Confirm whether check-in should be permitted after an event is marked Completed (proposal: yes for later attendance reconciliation; never for Cancelled/Draft events).

### Verification performed for this request (2026-12-14)

These checks cover the current checkout only. They do not verify Phase 2.5.0 registration/attendance behavior, which has no implementation yet.

| Check                                 | Status              | Actual result                                                                                                                                                     |
| ------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Event foundation and management tests | **PASS**            | `php artisan test --compact tests/Feature/EventFoundationTest.php tests/Feature/EventManagementTest.php`: 27 tests, 152 assertions. Existing event behavior only. |
| Full Laravel suite                    | **PASS**            | `php artisan test --compact`: 106 tests, 480 assertions. No registration/attendance tests are present.                                                            |
| Pint                                  | **PASS**            | `vendor/bin/pint --test`.                                                                                                                                         |
| PHPStan                               | **PASS**            | `vendor/bin/phpstan analyse --debug --memory-limit=1G`: 0 errors.                                                                                                 |
| Frontend formatting/lint              | **PASS**            | After formatting the edited Markdown with `npm run check:fix`, `npm run check` reported 88 formatted files and 79 linted files with no warnings/errors.           |
| TypeScript                            | **PASS**            | `npm run types:check`.                                                                                                                                            |
| Production build                      | **PASS**            | `npm run build`; optional `fontaine` warning only.                                                                                                                |
| Composer validation                   | **PASS**            | `composer validate --no-check-publish`.                                                                                                                           |
| Phase 2.5.0 behavior tests            | **NOT RUN**         | No schema/models/services exist yet; implementation is pending approval.                                                                                          |
| Configured MySQL migration status     | **PASS (reported)** | Developer terminal output shows all existing migrations `Ran`; `php artisan migrate` reports `Nothing to migrate`. Agent-side direct DB access remains blocked.   |
| Existing Events browser smoke         | **PASS**            | `/events` loaded as Demo Admin and the Create Event dialog rendered. No event data was submitted or changed.                                                      |
| Event dialog dismissal                | **BLOCKED**         | Cancel and Escape via computer-use controls did not dismiss; a reload restored the list. Confirm with ordinary mouse/keyboard interaction.                        |
| Registration/attendance browser tests | **NOT APPLICABLE**  | No registration or attendance UI/routes exist in Phase 2.5.0.                                                                                                     |

**Approval gate:** This proposal is pending review. Do not implement migrations, models, policies, services, or tests until explicit approval and resolution of the listed product decisions.

## 13. Security & lifecycle authorization fix (2026-12-17)

### Root cause

`AppServiceProvider::boot()` previously registered an unconditional global `Gate::before(fn (User $user): ?bool => $user->isSuperAdmin() ? true : null)`. Meanwhile, `EventPolicy` and `RunningSchedulePolicy` combined community-role authorization with entity-lifecycle checks (`status`, `recurring_schedule_id`, `starts_at->isFuture()`). Because `Gate::before` returned `true` before policy methods executed:

1. Super Admin bypassed entity-state checks in `EventPolicy` and `RunningSchedulePolicy`.
2. `EventController::pageEvent()` exposed `can_edit`, `can_publish`, `can_cancel`, `can_complete`, and `can_delete` as `true` for Super Admin even on Cancelled/Completed events.
3. `EventController::edit()` and `RunningScheduleController::edit()` allowed Super Admin to open the edit page (`200 OK`) for terminal Cancelled/Completed records.
4. `EventController::cancel()`, `complete()`, and `destroy()` did not catch `DomainException` thrown by `EventService`, producing uncaught HTTP 500 errors when invoked by Super Admin on invalid lifecycle states. `EventController::update()` also bound all `DomainException` messages to the `poster` field even for status-lifecycle errors.
5. `CommunityRecurringScheduleController` restricted users whose community role was `member` to active templates without excluding Super Admin.

### Architectural changes

1. **Scoped Super Admin authority to community policy:** Removed global `Gate::before` from `app/Providers/AppServiceProvider.php` and added `CommunityPolicy::before(User $user, string $ability): ?bool` in `app/Policies/CommunityPolicy.php`. `access-dashboard` continues to grant Super Admin access via `User::canAccessAdminDashboard()`.
2. **Separated role authorization from domain-state validation:** Removed entity-state checks from `EventPolicy` and `RunningSchedulePolicy` (and added an explicit `RunningSchedulePolicy::complete()` ability). Both policies now delegate purely to `CommunityPolicy::view`, preserving Owner/Admin community isolation and Member/unassigned denial.
3. **Centralized lifecycle predicates on models & services:** Added `canBeEdited()`, `canBePublished()`, `canBeCancelled()`, `canBeCompleted()`, and `canBeDeleted()` on `Event`, and `canBeEdited()`, `canBeCancelled()`, `canBeCompleted()`, and `canBeDeleted()` on `RunningSchedule`. `EventService` and `RunningScheduleService` refresh models and enforce these predicates, throwing `DomainException` on invalid state transitions.
4. **Controlled controller error handling & UI capability flags:**
    - `EventController::edit()` and `RunningScheduleController::edit()` redirect back to their respective `show` pages with a `status` validation error when a record is in a terminal state (after role authorization passes).
    - `EventController::update()`, `publish()`, `cancel()`, `complete()`, and `destroy()` catch `DomainException` and throw `ValidationException` bound to the appropriate field (`status`, `poster`, or `event`), eliminating uncaught HTTP 500s.
    - `EventController::pageEvent()` and `RunningScheduleController::pageSchedule()` combine `Gate::allows(...)` with model lifecycle predicates (`canBe*()`) so action visibility matches backend rules for all roles including Super Admin.
    - `resources/js/pages/schedules/show.tsx` displays `errors.status` / `errors.schedule` consistently with `events/show.tsx`.
    - `CommunityRecurringScheduleController` excludes Super Admin from the member-only `is_active = true` filter.

### Files modified

- `app/Providers/AppServiceProvider.php`
- `app/Policies/CommunityPolicy.php`
- `app/Policies/EventPolicy.php`
- `app/Policies/RunningSchedulePolicy.php`
- `app/Models/Event.php`
- `app/Models/RunningSchedule.php`
- `app/Services/EventService.php`
- `app/Services/RunningScheduleService.php`
- `app/Http/Controllers/EventController.php`
- `app/Http/Controllers/RunningScheduleController.php`
- `app/Http/Controllers/Api/V1/CommunityRecurringScheduleController.php`
- `resources/js/pages/schedules/show.tsx`
- `tests/Feature/EventManagementTest.php`
- `tests/Feature/ScheduleManagementTest.php`
- `tests/Feature/Authorization/RoleAuthorizationTest.php`
- `resume.md` and `test.md`

### Regression tests added

- `EventManagementTest::test_super_admin_cannot_bypass_event_lifecycle_restrictions_and_gets_controlled_errors`: verifies UI capability flags (`can_*`) and controlled validation errors (no 500s) for Super Admin across Draft, Published, Cancelled, and Completed events.
- `EventManagementTest::test_role_isolation_and_valid_lifecycle_actions_across_super_admin_owner_admin_and_member`: verifies 403 isolation for foreign Owners/Admins and Members (including on terminal events), controlled validation errors and valid transitions for own-community Admins, and valid global transitions for Super Admin.
- `ScheduleManagementTest::test_super_admin_cannot_bypass_running_schedule_lifecycle_restrictions`: verifies Super Admin cannot edit, re-transition, or delete Cancelled/Completed schedules, past one-time schedules, or recurring occurrences, while retaining authority to delete valid future one-time schedules.
- `ScheduleManagementTest::test_role_isolation_and_lifecycle_errors_across_owner_admin_and_member_schedules`: verifies 403 isolation for foreign Owners/Admins and Members, plus valid completion and subsequent controlled validation errors for own-community Admin.
- `RoleAuthorizationTest::test_super_admin_retains_community_authority_without_global_gate_bypass`: verifies Super Admin keeps `CommunityPolicy` and `access-dashboard` authority without bypassing unrelated gates.
- Updated 4 existing owner lifecycle assertions in `EventManagementTest` and `ScheduleManagementTest` from `403` to controlled session validation errors (`status`, `event`, `schedule`), reflecting the clean separation between authorization (`403`) and domain-state validation.

### Verification results (2026-12-17)

| Check                           | Status   | Actual result                                                                                                                                                                                                                       |
| ------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authorization & lifecycle tests | **PASS** | `php artisan test --compact tests/Feature/Authorization/RoleAuthorizationTest.php tests/Feature/EventFoundationTest.php tests/Feature/EventManagementTest.php tests/Feature/ScheduleManagementTest.php`: 64 passed, 599 assertions. |
| Full Laravel suite              | **PASS** | `php artisan test --compact`: 111 passed, 790 assertions.                                                                                                                                                                           |
| Pint                            | **PASS** | `vendor/bin/pint --test`: 0 issues.                                                                                                                                                                                                 |
| PHPStan                         | **PASS** | `vendor/bin/phpstan analyse --debug --memory-limit=1G`: level 7, 0 errors.                                                                                                                                                          |
| Frontend format/lint            | **PASS** | `npm run check`: 89 formatted files, 79 linted files, 0 warnings/errors.                                                                                                                                                            |
| TypeScript                      | **PASS** | `npm run types:check`: 0 errors.                                                                                                                                                                                                    |
| Production build                | **PASS** | `npm run build`: built in 907ms (optional `fontaine` warning only).                                                                                                                                                                 |

### Remaining limitations

- **Manual browser QA status (2026-12-17):** The developer reported manual browser QA completion for the security/lifecycle fix, but individual scenario pass/fail outcomes remain pending confirmation in `test.md`. Phase 2.2 manual browser QA is **NOT RUN**.
- Phase 2.5.0 remains unimplemented pending product-owner approval of the check-in window boundary and milestone scope.
- Event and schedule lifecycle transitions still do not use row-level `lockForUpdate()` for concurrent admin clicks (acceptable for current single-admin mutations; Phase 2.5.0 registration capacity paths will require explicit `lockForUpdate()` and MySQL concurrency tests).

## 14. Phase 2.2 Community & Member Management implementation (2026-12-17)

### Scope implemented

Resolves the previously documented Phase 2.2 repository gap with full Administrator Dashboard Community CRUD and Member Management:

- **Database migration (additive & reversible):** Added `database/migrations/2026_12_17_000000_add_management_columns_to_communities_table.php` introducing nullable `description` (`text`) and indexed nullable `archived_at` (`timestamp`) on `communities`, preserving all existing `restrictOnDelete` foreign keys from `events`, `running_schedules`, and `recurring_schedules`.
- **Community CRUD & safe archive/delete lifecycle:**
    - Scoped community listing (`GET /communities`) with name search, Active/Archived filter, real operational counts (`memberships`, `events`, `runningSchedules`, `recurringSchedules`), and pagination.
    - Create community (`POST /communities`) via modal dialog on `/communities`, assigning the creator as initial `Owner` transactionally in `CommunityMembershipService::createCommunity()`.
    - Community detail (`GET /communities/{community}`) and edit (`GET /communities/{community}/edit`, `PUT /communities/{community}`).
    - Archive & restore (`PATCH /communities/{community}/archive`, `PATCH /communities/{community}/restore`) preserving all historical schedules, recurring templates, events, and memberships; archived communities lock metadata edits and membership mutations until restored (enforced for all roles including Super Admin).
    - Safe hard delete (`DELETE /communities/{community}`) allowed only when a community has zero events, running schedules, and recurring templates; communities with operational history return a controlled validation error guiding the user to archive instead.
- **Member Management:**
    - Paginated member roster on `/communities/{community}` with search by user name/email and role filter (`owner`, `admin`, `member`).
    - Add existing registered user by normalized email (`POST /communities/{community}/members`), rejecting unknown users and duplicate memberships cleanly.
    - Change member role (`PATCH /communities/{community}/members/{membership}`) and remove member (`DELETE /communities/{community}/members/{membership}`), enforcing cross-community membership binding checks (`404` on mismatched community/membership ID), Owner-only assignment/demotion/removal of Owner roles, archived-community lock, last-Owner protection (including for Super Admin), and safe redirect when an actor removes or demotes themselves out of dashboard access.
- **Authorization & policies:**
    - Extended `CommunityPolicy` with `create()` (Super Admin + existing Owners; Admin/Member denied) and `archive()` (Super Admin + own-community Owner; Admin/Member denied).
    - Kept `CommunityPolicy::before()` strictly role/community-scoped (no global `Gate::before` restored); all lifecycle/domain state checks live in `Community::canBe*()` / `canManageMembers()`, `CommunityService`, and `CommunityMembershipService`.
    - Form Requests (`StoreCommunityRequest`, `UpdateCommunityRequest`, `StoreCommunityMemberRequest`, `UpdateCommunityMemberRequest`) enforce authorization before validation so unauthorized actors receive `403` before user email existence checks run.
- **Frontend UI & navigation:**
    - Added **Communities** link (`/communities`) to `resources/js/components/app-sidebar.tsx` and `resources/js/components/app-header.tsx` for dashboard-authorized users.
    - Added `resources/js/pages/communities/index.tsx`, `show.tsx`, `edit.tsx`, and `form.tsx` following existing Inertia + Radix UI + Tailwind conventions with loading, empty, error, and success states.
- **Dashboard Live Overview Totals (requested alongside Phase 2.2 QA):**
    - Added `app/Http/Controllers/DashboardController.php` and switched `GET /dashboard` in `routes/web.php` from static `Route::inertia(...)` to `DashboardController`.
    - Replaced starter-kit `PlaceholderPattern` boxes in `resources/js/pages/dashboard.tsx` with 4 scoped live overview cards (**Communities**, **Running Schedules**, **Recurring Schedules**, **Events**) plus an **Overview by community** table linking directly to `/communities/{id}`.
    - All dashboard totals are scoped through `ScheduleCommunityScope` (Super Admin sees platform-wide totals; Owner/Admin see only their assigned Owner/Admin communities).

### Files added / modified for Phase 2.2 & Dashboard Overview

- **Added:** `database/migrations/2026_12_17_000000_add_management_columns_to_communities_table.php`, `database/factories/CommunityFactory.php`, `app/Services/CommunityService.php`, `app/Http/Controllers/CommunityController.php`, `app/Http/Controllers/CommunityMemberController.php`, `app/Http/Controllers/DashboardController.php`, `app/Http/Requests/CommunityIndexRequest.php`, `app/Http/Requests/CommunityMemberIndexRequest.php`, `app/Http/Requests/StoreCommunityRequest.php`, `app/Http/Requests/UpdateCommunityRequest.php`, `app/Http/Requests/StoreCommunityMemberRequest.php`, `app/Http/Requests/UpdateCommunityMemberRequest.php`, `resources/js/pages/communities/index.tsx`, `resources/js/pages/communities/show.tsx`, `resources/js/pages/communities/edit.tsx`, `resources/js/pages/communities/form.tsx`, `tests/Feature/CommunityManagementTest.php`.
- **Updated:** `app/Models/Community.php`, `app/Policies/CommunityPolicy.php`, `app/Services/CommunityMembershipService.php`, `routes/web.php`, `resources/js/components/app-sidebar.tsx`, `resources/js/components/app-header.tsx`, `resources/js/pages/dashboard.tsx`, `tests/Feature/DashboardTest.php`, `resume.md`, `test.md`, `resume-gemini.md`.

### Phase 2.2 & Dashboard verification results (2026-12-17)

| Check                                    | Status      | Actual result                                                                                                                           |
| ---------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 2.2 feature tests                  | **PASS**    | `php artisan test --compact tests/Feature/CommunityManagementTest.php`: 9 passed, 203 assertions (`495ms`).                             |
| Dashboard feature tests                  | **PASS**    | `php artisan test --compact tests/Feature/DashboardTest.php`: 5 passed, 62 assertions (`314ms`).                                        |
| Full Laravel suite                       | **PASS**    | `php artisan test --compact`: 121 passed, 1048 assertions (`3.09s`).                                                                    |
| Pint                                     | **PASS**    | `vendor/bin/pint --test`: 0 issues.                                                                                                     |
| PHPStan                                  | **PASS**    | `vendor/bin/phpstan analyse --debug --memory-limit=1G`: level 7, 0 errors.                                                              |
| Frontend format/lint                     | **PASS**    | `npm run check`: 93 formatted files, 83 linted files, 0 warnings/errors.                                                                |
| TypeScript                               | **PASS**    | `npm run types:check`: 0 errors.                                                                                                        |
| Production build                         | **PASS**    | `npm run build`: built in `903ms` (optional `fontaine` warning only).                                                                   |
| Community route registration             | **PASS**    | `php artisan route:list --path=communities`: 11 web routes + 4 existing schedule API read routes.                                       |
| Disposable SQLite migration up/down      | **PASS**    | All 13 migrations ran up; Phase 2.2 migration rolled back and re-applied cleanly; temp file deleted.                                    |
| Disposable MySQL 9.6.0 migration up/down | **PASS**    | Ran up/rollback/up on temporary `awurawurun_phase22_verify`, then dropped temporary DB.                                                 |
| Local MySQL (`awurawurun`) migration     | **PASS**    | `php artisan migrate` applied `2026_12_17_000000_add_management_columns_to_communities_table` (`[6] Ran`); all 13 migrations are `Ran`. |
| Phase 2.2 & Dashboard manual browser QA  | **NOT RUN** | Ready for local browser QA via `test.md` §O.                                                                                            |

### Next recommended milestone

- Complete manual browser QA (`test.md` §O) and manual Insomnia QA (`test.md` §G), commit the security fix + Phase 2.2 + Dashboard overview + Mobile API Community Discovery changes when approved, then proceed to **Phase 2.5.0 (Registration & Attendance DB/backend foundation)** once the check-in time-window boundary (`events.starts_at <= now <= events.ends_at`, inclusive) is confirmed.

## 15. Mobile API Foundation & Community Discovery (2026-12-17)

### Scope implemented

Audited the existing `/api/v1` Sanctum API (7 prior routes) and implemented the Community Discovery endpoints and contract documentation for the future React Native + TypeScript client (9 total routes under `/api/v1`; see `docs/mobile-api-contract.md`):

- **New endpoints:**
    - `GET /api/v1/communities` (`Api\V1\CommunityController@index`): paginated list (`per_page` 1–50, default 15) with optional `search`, returning active communities the user belongs to (or all active communities for Super Admin) with `members_count` and `membership: { role, joined_at }`. Eager-loads memberships and counts to prevent N+1 queries.
    - `GET /api/v1/communities/{community}` (`Api\V1\CommunityController@show`): returns active community details and the user's membership role/joined timestamp; enforces `CommunityPolicy::viewMobile` (`403` for non-members) before archived-community `404` hiding.
- **Membership context enrichment (`/api/v1/me` & `/api/v1/auth/login`):**
    - Extended `User::authorizationContext(bool $adminOnly = false, bool $activeOnly = false)` with `community_id`, `community_name`, and `joined_at` alongside preserved `id`, `role`, and `community: { id, name }`.
    - `UserResource` calls `authorizationContext(activeOnly: true)` so mobile `/me` excludes archived communities while web `HandleInertiaRequests` (`adminOnly: true, activeOnly: false`) still shows archived communities to dashboard admins for restoration.
- **Consistent archived-community enforcement across mobile schedule APIs:**
    - `CommunityScheduleController` and `CommunityRecurringScheduleController` now enforce `abort_if($community->isArchived(), 404)` after `Gate::authorize('viewMobile', $community)` so unauthorized actors still get `403` and authorized actors (including Super Admin) cannot read archived communities through mobile endpoints.
- **Files added / modified:**
    - Added: `app/Http/Controllers/Api/V1/CommunityController.php`, `app/Http/Requests/Api/V1/CommunityIndexRequest.php`, `app/Http/Resources/Api/V1/CommunityResource.php`, `tests/Feature/Api/V1/CommunityDiscoveryApiTest.php`, `docs/mobile-api-contract.md`.
    - Updated: `routes/api.php`, `app/Models/User.php`, `app/Http/Resources/Api/V1/UserResource.php`, `app/Http/Controllers/Api/V1/CommunityScheduleController.php`, `app/Http/Controllers/Api/V1/CommunityRecurringScheduleController.php`, `test.md` (§G executable Insomnia guide + §P results), `resume.md`, `resume-gemini.md`.
- **Database changes:** None (reuses existing `communities` and `community_memberships` schema).
- **Automated verification:** 15 API tests (219 assertions) and full 128-test suite (1219 assertions) pass; Pint, PHPStan level 7, `npm run check`, `npm run types:check`, and `npm run build` pass. Manual Insomnia verification remains **NOT RUN** (`test.md` §G).
