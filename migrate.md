# Awurawurun Stack Migration Plan
**From:** Laravel 13 (PHP 8.3) + Inertia.js v3 + React 19  
**To:** ASP.NET Core (.NET 10 LTS, C#) + Vue 3 (Web) + React Native / Expo (Mobile)  
**Purpose:** Portfolio project demonstrating a clean ASP.NET Core (.NET 10) REST API (Model / Middleware / Controller structure), modern Vue 3 SPA, and cross-platform React Native mobile client.

---

## 1. Executive Summary & Strategy

This is a **clean rewrite using your existing codebase and `PRD.md` as the blueprint**, not an in-place conversion.

- **Keep `administrator/` untouched as a live reference** while building the new stack in sibling folders inside `/Users/mymac/Dev/Awurun/`.
- **Build API-first:** Unlike the Laravel app (which split admin pages over Inertia and mobile endpoints over Sanctum), `.NET 10` will expose **one unified REST API (`/api/v1/...`)** with OpenAPI/Swagger documentation that powers **both** the Vue 3 web admin and the React Native mobile app.
- **Target environment (already installed on your Mac):**
  - Apple M1 (`arm64`), 8 GB RAM
  - `.NET 10 SDK` (`10.0.405`, LTS) + `dotnet-ef` (`10.0.16`)
  - VS Code + `C# Dev Kit` + `Vue (Official)`
  - Node.js `v22.22.3` + `npm`
  - Database: **MySQL** (already installed, using `MySql.EntityFrameworkCore` 10.x) or **PostgreSQL** (`brew install postgresql@17` + `Npgsql.EntityFrameworkCore.PostgreSQL` 10.x). *Avoid SQL Server + Docker Desktop on 8 GB RAM.*

---

## 2. Target Repository Structure

Keep the legacy Laravel reference alongside the new multi-client architecture:

```text
Awurun/
├── PRD.md                    # Product specification (single source of truth)
├── migrate.md                # This migration plan
├── administrator/            # Existing Laravel + React app (reference only; archive/remove once parity is reached)
├── backend/                  # ASP.NET Core (.NET 10) Web API
│   ├── Awurun.sln
│   ├── Awurun.Api/
│   │   ├── Controllers/      # HTTP endpoints (Auth, Dashboard, Communities, Members, Schedules, Recurring, Events)
│   │   ├── Models/           # EF Core entities & enums (User, Community, CommunityMembership, RunningSchedule, RecurringSchedule, Event)
│   │   ├── Middleware/       # Global exception -> ProblemDetails, request logging, community role/auth context middleware
│   │   ├── Services/         # Domain logic (OccurrenceGeneration, CommunityMembership, RunningSchedule, Event, TokenService)
│   │   ├── DTOs/             # Typed request/response records & FluentValidation validators
│   │   ├── Data/             # AppDbContext, EF Core configurations, DbSeeder
│   │   ├── Migrations/       # EF Core migrations
│   │   ├── BackgroundJobs/   # Hosted service for daily recurring schedule occurrence generation
│   │   ├── Program.cs        # DI, Auth/JWT, CORS, Middleware pipeline, OpenAPI
│   │   └── appsettings.json  # DB connection string, JWT & storage settings
│   └── Awurun.Tests/         # xUnit unit & WebApplicationFactory integration tests
├── web/                      # Vue 3 + TypeScript + Vite + Tailwind v4 + shadcn-vue
└── mobile/                   # React Native (Expo) + TypeScript
```

> **Why this Model / Middleware / Controller structure?**  
> It is 100% idiomatic ASP.NET Core, maps directly to the Laravel folder structure you already know (`Models`, `Middleware`, `Controllers`, `Services`), avoids multi-project boilerplate, and stays fast and easy to maintain as a solo portfolio project.

---

## 3. Technology Mapping (Laravel → .NET 10 + Vue + React Native)

| Concern | Current (Laravel + React) | New (.NET 10 + Vue + React Native) |
| --- | --- | --- |
| **Backend Runtime & Framework** | PHP 8.3 / Laravel 13 | C# / ASP.NET Core Web API (`.NET 10 LTS`) |
| **ORM & Migrations** | Eloquent / `php artisan migrate` | EF Core 10 / `dotnet ef migrations` |
| **Database Driver** | SQLite / MySQL | `MySql.EntityFrameworkCore` (10.x) **or** `Npgsql.EntityFrameworkCore.PostgreSQL` (10.x) |
| **Validation** | Laravel Form Requests (`app/Http/Requests`) | `FluentValidation` + Typed Request DTOs |
| **Authentication** | Fortify (Session/2FA/Passkeys) + Sanctum | ASP.NET Core Identity + JWT Access Token + Refresh Token *(defer Passkeys to Phase 2)* |
| **Authorization** | Laravel Policies (`app/Policies`) | `[Authorize]` + Custom `IAuthorizationHandler` (Role & Community Scopes) |
| **Background Scheduler** | `GenerateScheduleOccurrences` Artisan command | `BackgroundService` (or Quartz.NET / Hangfire) |
| **Timezone Handling** | `CarbonImmutable` + IANA timezones | `NodaTime` (or `TimeZoneInfo.FindSystemTimeZoneById` with IANA IDs on macOS/Linux) |
| **API Documentation** | Manual | Built-in `.NET 10` OpenAPI + Scalar / Swagger UI |
| **Testing** | PHPUnit (`21` test files) | `xUnit` + `WebApplicationFactory` + `Testcontainers` / SQLite In-Memory |
| **Web Frontend** | Inertia.js v3 + React 19 + shadcn/Radix | Vue 3 + TypeScript + Vite + Vue Router + Pinia + TanStack Query + `shadcn-vue` |
| **Mobile App** | Not built yet | React Native (Expo) + TypeScript + Expo Router + TanStack Query |

---

## 4. Database Schema & Entities to Port

All 6 core tables from `administrator/database/migrations/` map directly to EF Core entities (plus ASP.NET Core Identity tables and new Phase 1 PRD tables for Registration & Attendance):

### 4.1 Core Tables (Existing Parity)
1. **`users`** *(extends `IdentityUser<long>`)*
   - `id`, `name`, `email` (unique), `password_hash`, `email_confirmed`, `is_super_admin` (`bool`), `created_at`, `updated_at`
2. **`communities`**
   - `id`, `name`, `description` (nullable), `archived_at` (nullable, indexed), `created_at`, `updated_at`
3. **`community_memberships`**
   - `id`, `community_id` (FK cascade), `user_id` (FK cascade), `role` (`owner | admin | member`), `created_at`, `updated_at`
   - Constraints: `UNIQUE(community_id, user_id)`, `INDEX(community_id, role)`, `INDEX(user_id)`
4. **`recurring_schedules`**
   - `id`, `community_id` (FK restrict), `title`, `description`, `start_time` (`TimeOnly`), `duration_minutes`, `location`, `latitude (10,7)`, `longitude (10,7)`, `distance_km (6,2)`, `difficulty`, `frequency` (`daily | weekly | monthly`), `weekdays` (JSON `int[]`), `day_of_month`, `starts_on` (`DateOnly`), `ends_on` (`DateOnly?`), `timezone`, `is_active`, `created_by` (FK set null), timestamps
   - Index: `(community_id, is_active, starts_on)`
5. **`running_schedules`**
   - `id`, `community_id` (FK restrict), `recurring_schedule_id` (nullable FK restrict), `title`, `description`, `schedule_date` (`DateOnly`), `starts_at` (UTC `DateTimeOffset`), `timezone`, `duration_minutes`, `location`, `latitude (10,7)`, `longitude (10,7)`, `distance_km (6,2)`, `difficulty`, `status` (`scheduled | cancelled | completed`), `created_by` (FK set null), timestamps
   - Constraints: `UNIQUE(recurring_schedule_id, schedule_date)`, `INDEX(community_id, schedule_date, status)`, `INDEX(community_id, starts_at)`
6. **`events`**
   - `id`, `community_id` (FK restrict), `title`, `slug`, `description`, `poster_path`, `location_name`, `location_address`, `latitude (10,7)`, `longitude (10,7)`, `starts_at` (UTC), `ends_at` (UTC), `timezone`, `registration_starts_at`, `registration_ends_at`, `capacity`, `status` (`draft | published | cancelled | completed`), `published_at`, `created_by` (FK set null), timestamps
   - Constraints: `UNIQUE(community_id, slug)`, `INDEX(community_id, status, starts_at)`

### 4.2 Unbuilt PRD Phase 1 Tables (Build Directly in .NET)
7. **`event_registrations`** *(PRD §6.7)* — `id`, `event_id`, `user_id`, `status`, `registered_at`, `cancelled_at` (`UNIQUE(event_id, user_id)`)
8. **`event_attendances`** *(PRD §6.8)* — `id`, `event_id`, `user_id`, `checked_in_by`, `checked_in_at`, `status` (`UNIQUE(event_id, user_id)`)

---

## 5. Critical Domain Rules & Invariants (Must Preserve)

Every business rule currently enforced in Laravel's `app/Services/` and `app/Policies/` must be carried over and covered by unit/integration tests:

- **Role Hierarchy & Scoping (`CommunityPolicy`, `ScheduleCommunityScope`):**
  - `SuperAdmin`: bypasses all community-scoped checks.
  - `Owner`: can create/edit/archive/restore/delete communities, assign/remove `Owner` roles, plus all `Admin` capabilities.
  - `Admin`: can manage `Admin`/`Member` memberships, running schedules, recurring schedules, and events within assigned communities only. Cannot create/edit/archive/delete communities or touch `Owner` memberships.
  - `Member`: mobile/read-only access to joined communities, schedules, events, and self-registration.
- **Membership Safety (`CommunityMembershipService`):**
  - Creating a community atomically adds the creator as `Owner` inside a DB transaction.
  - Archived communities **cannot** add/update/remove members until restored.
  - **Last-owner protection:** Cannot demote or remove the final remaining `Owner` of a community (enforce inside a transaction).
  - Adding a member requires an existing registered user email and rejects duplicates cleanly.
- **Running Schedules (`RunningScheduleService`):**
  - Only `scheduled` activities can be edited, cancelled, or marked completed.
  - Only **future one-time** (`recurring_schedule_id == null`) `scheduled` activities can be deleted.
  - Local `schedule_date` + `start_time` + IANA `timezone` must always be converted accurately to UTC `starts_at`.
- **Recurring Schedules (`OccurrenceGenerationService`):**
  - Generates separate `running_schedules` rows across a configurable horizon (default **30 days**), respecting `starts_on`, `ends_on`, `is_active`, and `frequency` (`daily`, `weekly` ISO weekdays `1–7`, `monthly` `day_of_month`).
  - Idempotent: relies on `UNIQUE(recurring_schedule_id, schedule_date)` so re-running never creates duplicate occurrences.
  - Editing or deactivating a template does **not** overwrite existing generated occurrences.
- **Events (`EventService`):**
  - Unique slug per community (`UNIQUE(community_id, slug)`), auto-suffixed on collision.
  - Events start as `draft`; poster upload is optional for drafts.
  - **Publishing guardrails:** Only `draft` events can be published, and publishing **requires** a valid stored poster (`image/jpeg`, `image/png`, `image/webp`), non-empty title & location, `ends_at > starts_at`, valid IANA timezone, and valid registration window.
  - Published events cannot remove their poster without replacing it.
  - Posters are stored privately on disk/object storage and served through an authorized endpoint; failed DB transactions must clean up orphaned uploaded files.

---

## 6. Unified REST API Contract (`/api/v1`)

| Module | Endpoints |
| --- | --- |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /me`, `PUT /me/profile`, `PUT /me/password` |
| **Dashboard** | `GET /dashboard` (counts + per-community breakdown scoped to caller) |
| **Communities** | `GET /communities`, `POST /communities`, `GET /communities/{id}`, `PUT /communities/{id}`, `PATCH /communities/{id}/archive`, `PATCH /communities/{id}/restore`, `DELETE /communities/{id}` |
| **Members** | `GET /communities/{id}/members`, `POST /communities/{id}/members`, `PATCH /communities/{id}/members/{membershipId}`, `DELETE /communities/{id}/members/{membershipId}` |
| **Running Schedules** | `GET /schedules`, `POST /schedules`, `GET /schedules/{id}`, `PUT /schedules/{id}`, `PATCH /schedules/{id}/cancel`, `PATCH /schedules/{id}/complete`, `DELETE /schedules/{id}` |
| **Recurring Schedules** | `GET /recurring-schedules`, `POST /recurring-schedules`, `GET /recurring-schedules/{id}`, `PUT /recurring-schedules/{id}`, `PATCH /recurring-schedules/{id}/active` |
| **Events** | `GET /events`, `POST /events` (multipart), `GET /events/{id}`, `GET /events/{id}/poster`, `PUT /events/{id}`, `PATCH /events/{id}/publish`, `PATCH /events/{id}/cancel`, `PATCH /events/{id}/complete`, `DELETE /events/{id}` |
| **Registrations & Attendance** *(PRD completion)* | `POST /events/{id}/register`, `DELETE /events/{id}/register`, `GET /events/{id}/registrations`, `POST /events/{id}/attendance/check-in` |

> **Standardized Response & Errors:** Use RFC 7807 **`ProblemDetails`** (built into ASP.NET Core) for all `400/401/403/404/409/422` errors, and a consistent `{ data, meta }` pagination wrapper for all list endpoints.

---

## 7. Phased Execution Roadmap

### Phase 0 — Environment & Database Setup (0.5 day)
- [x] Install `.NET 10 SDK` (`10.0.405`), `dotnet-ef` (`10.0.16`), VS Code `C# Dev Kit`, `Vue (Official)`
- [ ] Run `dotnet dev-certs https --trust`
- [ ] Decide database: use existing **MySQL** (`MySql.EntityFrameworkCore` 10.x) or install **PostgreSQL** (`brew install postgresql@17` + `Npgsql` 10.x)
- [ ] Create local dev database `awurun_dev`

### Phase 1 — .NET 10 Backend Foundation & Auth (2–3 days)
- [ ] Scaffold `backend/` solution (`Awurun.sln` + `Awurun.Api` + `Awurun.Tests`) with `Controllers/`, `Models/`, `Middleware/`, `Services/`, `DTOs/`, `Data/`, and `BackgroundJobs/`
- [ ] Configure EF Core `AppDbContext`, `Models/` entities & enums, unique/composite indexes, and initial migration
- [ ] Seed demo data (`Demo Owner`, `Demo Admin`, `Demo Member`, `Awurawurun Demo Community`)
- [ ] Implement ASP.NET Core Identity + JWT Access/Refresh Token auth in `AuthController` (`/auth/login`, `/auth/register`, `/auth/refresh`, `/auth/logout`, `/me`)
- [ ] Add custom `Middleware/` (global `ExceptionHandlingMiddleware` returning `ProblemDetails`, request logging, community role/access guards) + CORS & OpenAPI/Scalar UI
- [ ] Configure role & community-scoped authorization policies (`SuperAdmin`, `Owner`, `Admin`, `Member`)

### Phase 2 — Port Core Backend Modules + Tests (4–6 days)
- [ ] **Communities & Memberships** (CRUD, archive/restore, member role management, last-owner lock, transactions)
- [ ] **Running Schedules** (CRUD, filtering/pagination, timezone → UTC conversion, cancel/complete/delete guards)
- [ ] **Recurring Schedules & Occurrence Generator** (CRUD, toggle active, idempotent 30-day horizon generator + daily `BackgroundService`)
- [ ] **Events** (CRUD, unique slug generation, private poster upload/serving/cleanup, draft → publish validation)
- [ ] **Dashboard** (role-scoped summary metrics & community breakdown)
- [ ] Write `xUnit` unit tests (domain invariants) + `WebApplicationFactory` integration tests (role permissions & endpoints)

### Phase 3 — Vue 3 Admin Web App (4–6 days)
- [ ] Scaffold `web/` with `npm create vue@latest` (TypeScript, Vue Router, Pinia, ESLint/Prettier) + Tailwind v4 + `shadcn-vue`
- [ ] Generate typed API client from `.NET` OpenAPI schema (`openapi-typescript` / `orval`) + Axios/TanStack Query + JWT refresh interceptor
- [ ] Build Auth & Layout shell (Login, Register, Sidebar navigation, Profile/Password settings, role-aware UI guards)
- [ ] Build Admin pages:
  - [ ] Dashboard
  - [ ] Communities + Community detail & Members management
  - [ ] Running Schedules (index, filters, create/edit modal, detail actions)
  - [ ] Recurring Schedules (index, filters, create/edit modal, detail & generated occurrences)
  - [ ] Events (index, filters, create/edit with poster preview, detail & publish/cancel/complete lifecycle)

### Phase 4 — Complete Remaining PRD Features (2–3 days)
- [ ] Backend + Vue Admin: **Event Registration** (capacity enforcement, registration window checks, registrant list)
- [ ] Backend + Vue Admin: **Event Attendance** (check-in endpoint, attendance roster)

### Phase 5 — React Native Mobile App (Expo) (4–6 days)
- [ ] Scaffold `mobile/` with `npx create-expo-app@latest` (TypeScript, Expo Router)
- [ ] Wire shared OpenAPI TypeScript types + SecureStore JWT storage + TanStack Query
- [ ] Build member flows:
  - [ ] Login / Register / Profile
  - [ ] My Communities list & detail
  - [ ] Upcoming Running Schedules feed & detail
  - [ ] Published Events feed, detail, & one-tap Event Registration / Cancellation
- [ ] Test on physical device via **Expo Go** (keeps M1 8 GB RAM responsive)

### Phase 6 — Portfolio Polish & Showcase (1–2 days)
- [ ] Run full automated test suite (`dotnet test`, Vue build/typecheck, end-to-end QA across Admin, Owner, and Member)
- [ ] Write a crisp root `README.md` with architecture diagram, tech stack rationale, local setup instructions, API docs screenshot (Scalar/Swagger), and screenshots of Vue Web + React Native Mobile
- [ ] Optional: Add GitHub Actions CI (`dotnet test`, `npm run build` for `web/` and `mobile/`) and remove/archive legacy `administrator/` folder once parity is verified

---

## 8. Bugs from the Old App — Do Not Repeat

During QA testing of the Laravel + React app, we caught 4 real issues to explicitly prevent in the new `.NET + Vue` build:

1. **Default `<select>` state mismatch:** Always initialize `community_id` with a real fallback (`communities[0]?.id`) rather than `''` so single-community users are never blocked from submitting forms.
2. **Dropdown modal lock across SPA routes:** Use non-modal navigation dropdowns (or close menus cleanly before route navigation) so Logout → Login never freezes page interactivity.
3. **Flex container table overflow:** Always apply `w-full min-w-0` on page wrappers inside flex layouts so wide tables scroll horizontally inside their own wrapper instead of clipping header/action buttons off-screen.
4. **Enum display formatting:** Format backend enum values (`beginner`, `scheduled`, `draft`) through a shared frontend label helper instead of rendering raw lowercase strings.

---

## 9. Scope Cuts to Keep Velocity High (Defer to v2)

To finish a strong, complete portfolio project without getting bogged down:
- **Defer WebAuthn Passkeys** (complex FIDO2 ceremony; JWT + Identity + optional TOTP 2FA is plenty for v1).
- **Defer Docker / SQL Server** locally (use native MySQL or PostgreSQL on macOS; add a `Dockerfile` only at the end for deployment/portfolio bonus).
- **Defer push notifications & payment gateways** (already out of Phase 1 scope in `PRD.md`).
