# Awurawurun — Project Handover (`resume-gemini.md`)

**Last updated:** 2026-12-17 (Mobile API Foundation & Community Discovery implemented and automated-verified)  
**Git repository root:** `/Users/mymac/Dev/Awurun`  
**Application directory:** `administrator` (Laravel 13 + React/Inertia monolith)  
**Active branch:** `administrator` (tracking `origin/administrator`, HEAD `a345422`, uncommitted security-fix + Phase 2.2 + Dashboard + Mobile API working tree)  
**Purpose:** Concise, repository-verified project handover accompanying `resume.md`, `test.md`, and `docs/mobile-api-contract.md`.

---

## 1. Product Overview

**Awurawurun** is a running-community management platform connecting community administrators and members in one modular monolith:

1. **Administrator Dashboard** (`administrator/`) — Web application for Super Admins, Community Owners, and Community Admins (active development on branch `administrator`).
2. **Member Mobile Application** _(future)_ — Planned React Native + TypeScript app consuming the versioned `/api/v1` REST API.

Planned capabilities span community/member management, one-time and recurring running schedules, events, registrations, attendance/check-in, analytics, Strava integration, native GPS tracking, leaderboards/achievements, and future paid-event payments.

---

## 2. Confirmed Technology Stack & Runtime

Verified directly from `composer.json`, `package.json`, `phpunit.xml`, and local environment checks:

| Layer                 | Confirmed Stack / Version                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------- |
| **PHP Runtime**       | PHP `8.4.21` (constraint `^8.3`)                                                                           |
| **Backend Framework** | Laravel `^13.17` (modular monolith)                                                                        |
| **Web Auth**          | Laravel Fortify `^1.45.0` (sessions, email verification, password reset, 2FA, passkeys)                    |
| **API Auth**          | Laravel Sanctum `^4.5` (personal access tokens under `/api/v1`)                                            |
| **Local Database**    | MySQL `9.6.0` (database `awurawurun` at `127.0.0.1:3306`)                                                  |
| **Test Database**     | In-memory SQLite (`SQLite 3.53.0` via `phpunit.xml`)                                                       |
| **Frontend**          | React `^19.2.0`, TypeScript `^5.7.2`, Inertia.js `^3.0.0`, Tailwind CSS `^4.0.0`                           |
| **Frontend Tooling**  | Vite Plus (`vite-plus 1.8.0` / `vp`), `@laravel/vite-plugin-wayfinder`, Radix UI, `lucide-react`, `sonner` |
| **Node Runtime**      | Node.js `v22.22.3`                                                                                         |
| **Quality Tooling**   | PHPUnit `^12.5.23`, Pint `^1.27`, Larastan/PHPStan `^3.9` (level 7), `vp check`, `tsc --noEmit`            |

---

## 3. Repository & Git State

- **Git root:** `/Users/mymac/Dev/Awurun` containing `.gitignore`, `PRD.md`, and `administrator/`.
- **Branches:**
    - `administrator` (`HEAD`, `origin/administrator`) — `a345422` (`chore: add root .gitignore and untrack .DS_Store`)
    - `main` (`origin/main`) — `d42a0da` (`first commit, administrator`)
- **Diff (`main..administrator`):** Only root `.gitignore` and untracking `.DS_Store`. Application code is identical across both branches.
- **Note on prior docs:** `resume.md` and `test.md` still note _"no `.git` metadata"_ — Git has since been initialized at `/Users/mymac/Dev/Awurun`. Because Git history starts after Phase 2.4.1, no earlier Phase 2.2 commits exist in Git.
- **Directory constraints:** Never place Laravel files in the repo root or create a nested `administrator/administrator`.

---

## 4. Architecture & Core Decisions

1. **Modular monolith:** Laravel remains the single backend for both the Inertia admin dashboard and the future React Native mobile app.
2. **Thin controllers, domain services:** Business logic lives in `app/Services/`, validation in `app/Http/Requests/`, authorization in `app/Policies/` + Gates, and mobile responses in `app/Http/Resources/Api/V1/`.
3. **Dual authentication:** Fortify manages browser sessions (`auth`, `verified`, `can:access-dashboard`); Sanctum manages mobile bearer tokens (`auth:sanctum`, `throttle:api-login`). API errors under `/api/*` are normalized to `{ success: false, message, errors }` in `bootstrap/app.php`.
4. **Role model & authorization separation (updated 2026-12-17):**
    - Global **Super Admin**: `users.is_super_admin` — explicitly scoped in `CommunityPolicy::before()`, `User::canAccessAdminDashboard()` (for `access-dashboard`), and `ScheduleCommunityScope::forUser()`. Global `Gate::before` was removed from `AppServiceProvider` so Super Admin cannot bypass lifecycle rules or unrelated future gates.
    - Community roles: `owner`, `admin`, `member` in `community_memberships` (unique per `(community_id, user_id)`).
    - `EventPolicy` and `RunningSchedulePolicy` enforce role/community authorization only (delegating to `CommunityPolicy::view`). Entity-state/lifecycle rules live in model predicates (`Event::canBe*()`, `RunningSchedule::canBe*()`) and services (`EventService`, `RunningScheduleService`), with controllers returning controlled validation errors (`status`, `poster`, `event`, `schedule`) rather than uncaught `DomainException` HTTP 500s.
    - Shared Inertia auth props (`HandleInertiaRequests`) expose `authorizationContext(adminOnly: true)` to the admin web UI; `/api/v1/me` returns all community memberships including `member`.
    - Web queries scope accessible communities via `ScheduleCommunityScope`.
5. **Timezone handling:** Schedules and Events store UTC timestamps alongside an IANA `timezone` string. Requests convert local wall times to UTC and reject invalid timezones and nonexistent DST wall times.
6. **Recurring schedules:** Recurring templates (`recurring_schedules`) generate independent `running_schedules` rows idempotently via `OccurrenceGenerationService` (unique `(recurring_schedule_id, schedule_date)`), triggered on template create/activate and daily at `00:05` via `schedules:generate-occurrences` (`routes/console.php`). Editing a template affects only future not-yet-generated dates.
7. **Event posters:** Stored on the private `local` disk (`storage/app/private/event-posters/...`), streamed through policy-protected `GET /events/{event}/poster` (`Cache-Control: private, no-store`). Publishing requires a valid JPEG/PNG/WebP poster.

---

## 5. Roadmap & Verified Phase Status

| Phase                  | Scope                                                    | Verified Repository Status                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 1**            | Administrator foundation & Fortify auth                  | **Implemented.** Auth, settings, Inertia 3 shell, dashboard route, and automated tests pass.                                                                                                                                                                                                                                                                                                                                                                            |
| **Phase 2.0**          | Mobile REST API foundation & Community Discovery         | **Implemented & automated-verified (2026-12-17).** 9 routes under `/api/v1`: login, logout, `/me` (with active `community_id`, `community_name`, `role`, `joined_at`), `GET /api/v1/communities`, `GET /api/v1/communities/{community}`, plus 4 schedule/recurring read endpoints. Archived communities hidden (`404` after `403` auth). Contract in `docs/mobile-api-contract.md`; Insomnia guide in `test.md` §G (**NOT RUN**).                                       |
| **Phase 2.1**          | Role & Authorization foundation                          | **Implemented.** `is_super_admin`, `communities`, `community_memberships`, `CommunityPolicy`, `CommunityMembershipService` (with last-owner protection), `access-dashboard` gate, `RoleDemoSeeder`, feature tests pass.                                                                                                                                                                                                                                                 |
| **Phase 2.2**          | Community Management (CRUD & members)                    | **Implemented & automated-verified (2026-12-17).** Additive migration (`description`, `archived_at`) verified up/down on disposable SQLite & MySQL 9.6.0 and applied to local `awurawurun` (`[6] Ran`). Community CRUD, archive/restore, safe history-preserving delete, member add/role-change/remove/search/pagination, Inertia UI (`resources/js/pages/communities/`), sidebar/header nav, and 9 feature tests (203 assertions) pass. Manual browser QA **NOT RUN**. |
| **Phase 2.3**          | Running Schedule & Recurring Schedules                   | **Implemented (automated pass; manual browser/Insomnia pending).** Web CRUD/dialogs, recurring template engine, daily command, 4 Sanctum read endpoints, and `ScheduleManagementTest` pass.                                                                                                                                                                                                                                                                             |
| **Phase 2.4.0**        | Event Management DB/Model/Policy foundation              | **Implemented & verified.** `events` migration, `Event` model, `EventStatus` enum, `EventPolicy`, `EventFoundationTest` pass.                                                                                                                                                                                                                                                                                                                                           |
| **Phase 2.4.1**        | Event authoring, lifecycle & posters                     | **Implemented & hardened (2026-12-17).** `EventController`, `EventService`, Form Requests, 10 web routes, Inertia pages (`resources/js/pages/events/`), `EventManagementTest` pass. Super Admin `Gate::before` lifecycle bypass fixed. Developer reported manual QA completion on 2026-12-17 (scenario-level details pending confirmation). No event API routes exist yet.                                                                                              |
| **Phase 2.5.0**        | Registration & Attendance DB/backend foundation          | **Design documented; implementation pending explicit approval.** DB compatibility for `active_user_id` generated column is now verified on MySQL `9.6.0` and SQLite `3.53.0`.                                                                                                                                                                                                                                                                                           |
| **Phase 2.5.1–2.5.4**  | Registration API, Admin Participants, Check-in & QA      | **Not implemented.**                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| **Phase 2.6**          | Dashboard Overview & Analytics                           | **Partial (live overview totals implemented 2026-12-17).** `/dashboard` displays scoped live totals (Communities, Running Schedules, Recurring Schedules, Events) and per-community breakdown via `DashboardController`. Attendance/activity analytics remain unimplemented.                                                                                                                                                                                            |
| **Phase 3–4 / Future** | Strava, GPS tracking, Leaderboards, Payments, Mobile App | **Not implemented.**                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

---

## 6. Database Schema & Migrations

All **13** migrations in `database/migrations/` are **`Ran`** in local MySQL `awurawurun` (batches 1–6):

1. `0001_01_01_000000_create_users_table`
2. `0001_01_01_000001_create_cache_table`
3. `0001_01_01_000002_create_jobs_table`
4. `2024_01_01_000000_create_passkeys_table`
5. `2025_08_14_170933_add_two_factor_columns_to_users_table`
6. `2026_12_12_000000_create_personal_access_tokens_table`
7. `2026_12_12_130000_add_is_super_admin_to_users_table`
8. `2026_12_12_130100_create_communities_table`
9. `2026_12_12_130200_create_community_memberships_table`
10. `2026_12_12_140000_create_recurring_schedules_table`
11. `2026_12_12_140100_create_running_schedules_table`
12. `2026_12_14_000000_create_events_table`
13. `2026_12_17_000000_add_management_columns_to_communities_table` _(adds nullable `description` and indexed nullable `archived_at` to `communities`)_

### Key Foreign-Key & Integrity Rules

- `community_memberships`: cascades on community/user delete; unique `(community_id, user_id)`.
- `recurring_schedules`: `restrictOnDelete` on `community_id`; `nullOnDelete` on `created_by`.
- `running_schedules`: `restrictOnDelete` on `community_id` and `recurring_schedule_id`; `nullOnDelete` on `created_by`; unique `(recurring_schedule_id, schedule_date)`.
- `events`: `restrictOnDelete` on `community_id`; `nullOnDelete` on `created_by`; unique `(community_id, slug)`; indexes on `(community_id, status, starts_at)` and `(community_id, starts_at)`. No soft deletes, no payment columns.

---

## 7. Key Source Map & Registered Routes

### Backend

- **Routes:** `routes/web.php`, `routes/api.php`, `routes/console.php`, `routes/settings.php` (93 routes total, including 11 `/communities` web routes and 9 `/api/v1` mobile API routes).
- **Models:** `User`, `Community`, `CommunityMembership`, `RunningSchedule`, `RecurringSchedule`, `Event`.
- **Factories:** `UserFactory`, `CommunityFactory`.
- **Enums:** `CommunityRole`, `RunningScheduleStatus`, `RecurrenceFrequency`, `EventStatus`.
- **Policies:** `CommunityPolicy`, `RunningSchedulePolicy`, `RecurringSchedulePolicy`, `EventPolicy`.
- **Services:** `CommunityService`, `CommunityMembershipService`, `ScheduleCommunityScope`, `RunningScheduleService`, `RecurringScheduleService`, `OccurrenceGenerationService`, `EventService`.
- **Web Controllers:** `DashboardController`, `CommunityController`, `CommunityMemberController`, `RunningScheduleController`, `RecurringScheduleController`, `EventController`, `Settings/ProfileController`, `Settings/SecurityController`.
- **API Controllers (`/api/v1` — contract in `docs/mobile-api-contract.md`):**
    - `AuthController`: `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/me`
    - `CommunityController`: `GET /api/v1/communities`, `GET /api/v1/communities/{community}`
    - `CommunityScheduleController`: `GET /api/v1/communities/{community}/schedules`, `GET /api/v1/communities/{community}/schedules/{schedule}`
    - `CommunityRecurringScheduleController`: `GET /api/v1/communities/{community}/recurring-schedules`, `GET /api/v1/communities/{community}/recurring-schedules/{recurringSchedule}`
- **Seeder:** `RoleDemoSeeder` creates `Awurawurun Demo Community`, `owner@awurawurun.test` (`OwnerPassword123!`), and `admin@awurawurun.test` (`AdminPassword123!`). No Super Admin or Member is seeded.

### Frontend (`resources/js/`)

- **Entry & layouts:** `app.tsx` (Inertia 3 layout resolver + Sonner `Toaster`), `layouts/app-layout.tsx`, `layouts/auth-layout.tsx`, `layouts/settings/layout.tsx`.
- **Navigation:** `components/app-sidebar.tsx`, `components/app-header.tsx` (Dashboard, Communities, Running Schedules, Recurring Schedules, Events).
- **Domain pages:**
    - `pages/dashboard.tsx`
    - `pages/communities/` (`index`, `show`, `edit`, `form`)
    - `pages/schedules/` (`index`, `create`, `edit`, `show`, `form`)
    - `pages/recurring-schedules/` (`index`, `create`, `edit`, `show`, `form`, `recurrence-pattern.ts`)
    - `pages/events/` (`index`, `edit`, `show`, `form`)
    - `pages/auth/` & `pages/settings/`

---

## 8. Verified Baseline Check Results (2026-12-17)

All automated checks were executed directly against the current security-fix + Phase 2.2 working tree:

| Check                            | Command                                                                                                              | Result                                                                      |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Mobile API feature tests         | `php artisan test --compact tests/Feature/Api/V1/AuthApiTest.php tests/Feature/Api/V1/CommunityDiscoveryApiTest.php` | **PASS** — 15 tests, 219 assertions (`420ms`)                               |
| Phase 2.2 feature tests          | `php artisan test --compact tests/Feature/CommunityManagementTest.php`                                               | **PASS** — 9 tests, 203 assertions (`495ms`)                                |
| Dashboard feature tests          | `php artisan test --compact tests/Feature/DashboardTest.php`                                                         | **PASS** — 5 tests, 62 assertions (`314ms`)                                 |
| Full Laravel suite               | `php artisan test --compact`                                                                                         | **PASS** — 128 tests, 1219 assertions (SQLite `:memory:`)                   |
| PHP formatting                   | `vendor/bin/pint --test`                                                                                             | **PASS** — 0 issues                                                         |
| Static analysis                  | `vendor/bin/phpstan analyse --debug --memory-limit=1G`                                                               | **PASS** — Level 7, 0 errors                                                |
| Frontend format/lint             | `npm run check`                                                                                                      | **PASS** — 94 files formatted, 83 linted files, 0 warnings/errors           |
| TypeScript                       | `npm run types:check`                                                                                                | **PASS** — 0 errors                                                         |
| Production build                 | `npm run build`                                                                                                      | **PASS** — built cleanly (optional `fontaine` warning only)                 |
| Disposable SQLite migration      | Temp SQLite up/down/up                                                                                               | **PASS** — all 13 migrations clean; temp file removed                       |
| Disposable MySQL 9.6.0 migration | Temp `awurawurun_phase22_verify` up/down/up                                                                          | **PASS** — clean up/down/up; temp DB dropped                                |
| Local MySQL status               | `php artisan migrate` & `php artisan migrate:status`                                                                 | **PASS** — all 13 migrations `Ran` on MySQL `9.6.0` (`awurawurun`, batch 6) |

---

## 9. Resolved Defects, Remaining Risks & Technical Debt

### Resolved (2026-12-17)

- **Super Admin `Gate::before` lifecycle bypass (FIXED):** Removed global `Gate::before` from `AppServiceProvider`, scoped Super Admin community authority to `CommunityPolicy::before()`, separated role policies from model/service lifecycle predicates (`canBe*()`), added controlled `DomainException` → `ValidationException` handling across controllers, and added lifecycle error banner to `resources/js/pages/schedules/show.tsx`.
- **Phase 2.2 Community & Member Management gap (IMPLEMENTED):** Full Community CRUD, archive/restore, safe history-preserving delete, member add/role-change/remove/search/pagination, Inertia pages, and 9 feature tests (203 assertions).

### Remaining Medium Severity Risks

1. **Manual QA Pending:** Phase 2.2 & Dashboard browser workflows (`test.md` §O) and Mobile API Insomnia checklist (`test.md` §G) are **NOT RUN**, and scenario-level outcomes for the earlier security-fix browser QA remain pending confirmation.
2. **Partial DST Validation in `EventRequest`:** `registration_starts_at_local` and `registration_ends_at_local` only run nonexistent-DST checks when _both_ fields are present simultaneously.
3. **Published Event Slug Re-generation:** `EventService::update()` re-generates `slug` on title edits even for Published events and does not lock the community row during `update()`.
4. **Concurrent Admin Event/Schedule Lifecycle Mutations:** Event and schedule lifecycle transitions refresh models before checking state without row-level `lockForUpdate()` locks (Community & Membership mutations use `lockForUpdate()`).
5. **Timestamp Column Consistency:** `running_schedules.starts_at` uses `dateTime` while `events.*_at` and `communities.archived_at` use `timestamp`.
6. **No Isolated MySQL Test Database Configured:** Automated PHPUnit suite runs on SQLite `:memory:`; SQLite ignores `SELECT ... FOR UPDATE`, so an isolated disposable MySQL test DB is still needed to substantiate Phase 2.5.0 concurrency/overbooking tests.

### Low Severity

7. `EventController::pageEvent()` calls `Storage::disk('local')->exists(...)` per row on the index page (acceptable on local disk; latency risk on S3).
8. `EventController::index()` date filters (`from`/`to`) compare against UTC `starts_at` via `whereDate()`.
9. Starter-kit leftovers: `app-sidebar.tsx` and `app-header.tsx` still link to `laravel/react-starter-kit`, `README.md` still describes Stage 1 only, and an old `database/database.sqlite` (116 KB) sits in `database/`.

---

## 10. Phase 2.5.0 Confirmed Decisions & Pending Approval Gate

### Confirmed Product Decisions

| Topic                                        | Confirmed Rule                                                               |
| -------------------------------------------- | ---------------------------------------------------------------------------- |
| Who can register?                            | All community membership roles (`owner`, `admin`, `member`)                  |
| Registration closing                         | At `events.starts_at` when `registration_ends_at` is `null`                  |
| Check-in availability                        | Must follow the agreed time window                                           |
| Member removed after registration            | Existing registration remains valid                                          |
| Check-in after event Completed               | Allowed, subject to the time-window rule                                     |
| Generated database column (`active_user_id`) | **Mandatory** — verified supported on both MySQL `9.6.0` and SQLite `3.53.0` |

### Confirmed Schema Design (Not Yet Implemented)

- **`event_registrations`:** `id`, `event_id` (`restrictOnDelete`), `user_id` (nullable, `nullOnDelete`), `status` (`registered` | `cancelled`), `registered_at`, `cancelled_at` (nullable), `active_user_id` (nullable stored generated column: `user_id` when `status = 'registered'`, else `NULL`), timestamps; unique `(event_id, active_user_id)`, indexes `(event_id, status)` and `(user_id, status)`.
- **`event_attendances`:** `id`, `event_registration_id` (unique, `restrictOnDelete`), `checked_in_at`, `checked_in_by` (nullable, `nullOnDelete`), timestamps. No row = not checked in.
- **Relationships:** `Event hasMany EventRegistration`, `User hasMany EventRegistration`, `EventRegistration belongsTo Event & User`, `EventRegistration hasOne EventAttendance`, `EventAttendance belongsTo EventRegistration & User (checkedInBy)`. No duplicate direct `Community -> registrations` relation.
- **Scope restriction:** Phase 2.5.0 is database + backend foundation only (no registration/attendance UI, API routes, or controllers unless explicitly added to approved scope).

### Open Decisions Waiting on Product-Owner Approval

1. **Exact check-in window boundary:** Confirm whether check-in is strictly `events.starts_at <= now <= events.ends_at` (inclusive), including for `Completed` events, or whether a pre-start/post-end grace buffer is desired.
2. **Next approved milestone:** After local `php artisan migrate` + Phase 2.2 manual browser QA (`test.md` §O) and commit approval, proceed to **Phase 2.5.0 (Registration & Attendance DB/backend foundation)**.
