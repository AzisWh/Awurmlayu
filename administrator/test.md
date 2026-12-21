# Awurawurun — Setup and Testing Guide

**Last reviewed:** 2026-12-17 (Mobile API Foundation & Community Discovery implemented and automated-verified; Insomnia guide updated)  
Run commands from the Laravel project root (`administrator`). This guide follows the current checkout. Phase 2.2 Community & Member Management, live scoped Dashboard overview totals, Mobile API `/api/v1` (Auth, Community Discovery, Schedule & Recurring Schedule reads — 9 endpoints, see `docs/mobile-api-contract.md`), Phase 2.3 schedules, Phase 2.4.0/2.4.1 event foundation and web management, and the 2026-12-17 security/lifecycle authorization fix are present. Event registration, attendance, mobile event endpoints, Strava, GPS, and payments are not implemented.

## A. Prerequisites

- PHP **8.3+** with Laravel-required extensions, including `pdo_mysql` and `pdo_sqlite`.
- Composer **2.x**.
- Node.js **22.18+** or **24.11+**, with npm.
- MySQL **8.0+ recommended** for local development.
- Composer and npm dependencies installed from `composer.lock` and `package-lock.json`.
- Local `.env` with an application key, application URL, database credentials, session/cache settings, and mail configuration. Do not overwrite an existing `.env` or share secrets.
- MySQL server running and a database/account available before applying local migrations.

Feature tests use in-memory SQLite and do not require MySQL. The full migrations, including the new events table, passed on a disposable SQLite database. The agent environment could not connect to `127.0.0.1:3306`; the developer later supplied terminal output showing all existing MySQL migrations as `Ran` and `php artisan migrate` returning `Nothing to migrate`. No migration was run by the agent.

## B. Initial setup

Run in order and confirm the target database before applying migrations.

### 1. Install PHP dependencies

```sh
composer install
```

Installs the locked Laravel, Fortify, and Sanctum packages into `vendor/`. Success completes without dependency errors.

### 2. Prepare `.env` only if absent

```sh
test -f .env || cp .env.example .env
```

Copies the example only when there is no existing `.env`. No output is normal. Keep existing local credentials and inspect/edit them instead of replacing them.

### 3. Install frontend dependencies

```sh
npm install
```

Installs dependencies from `package-lock.json`. Success completes without npm errors.

### 4. Create a local database if needed

```sh
mysql -u root -p -e "CREATE DATABASE awurawurun CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
```

Creates the database and prints `Query OK`. Skip if it already exists; do not drop or recreate a database containing data.

### 5. Configure `.env`

Example local values; use credentials that match your MySQL setup:

```dotenv
APP_NAME=Awurawurun
APP_ENV=local
APP_DEBUG=true
APP_URL=http://localhost:8000
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=awurawurun
DB_USERNAME=root
DB_PASSWORD=your-local-mysql-password
MAIL_MAILER=log
```

`MAIL_MAILER=log` records verification/reset links in `storage/logs/laravel.log`; it does not deliver inbox email.

### 6. Generate the key only when blank

```sh
php artisan key:generate
```

Run only if `APP_KEY` is empty. Success prints `Application key set successfully.` Do not regenerate a key for an environment with encrypted data.

### 7. Check and apply migrations

```sh
php artisan migrate:status
```

Read-only status check. If it fails, confirm MySQL is running and `.env` points to the intended database.

```sh
php artisan migrate
```

Applies pending migrations, including the schedule tables, without resetting existing data. Review the selected database first. Never use `migrate:fresh`, `db:wipe`, `truncate`, or drop tables to troubleshoot.

### 8. Seed local Owner/Admin accounts (optional)

```sh
php artisan db:seed
```

Runs the existing idempotent Owner/Admin demo seeder. It creates/updates two verified accounts and a demo community without deleting unrelated records. Rerunning resets those accounts' local passwords and demo-community roles.

| Role  | Email                   | Password            |
| ----- | ----------------------- | ------------------- |
| Owner | `owner@awurawurun.test` | `OwnerPassword123!` |
| Admin | `admin@awurawurun.test` | `AdminPassword123!` |

No Member or Super Admin account is seeded. These credentials are local-only and unsafe for production.

### 9. Start Laravel and Vite

Terminal 1:

```sh
php artisan serve
```

Success shows a URL, normally `http://127.0.0.1:8000`.

Terminal 2:

```sh
npm run dev
```

Success shows Vite at `http://localhost:5173`. Browse to `http://localhost:8000`; `/` redirects to `/dashboard`.

### 10. Start the recurring scheduler locally

```sh
php artisan schedule:work
```

Keeps Laravel's scheduler running so the daily 00:05 occurrence-generation event can execute. Leave it running in a separate terminal. To invoke generation immediately instead:

```sh
php artisan schedules:generate-occurrences
```

Expected: `Generated N schedule occurrence(s).` Repeating the command should generate `0` additional rows for dates already created. In production, configure the platform cron to run `php artisan schedule:run` once per minute. If the scheduler was offline, recovery fills from the current local date forward; it does not backfill missed past occurrences.

## C. Automated checks

### Laravel tests

```sh
php artisan test --compact
```

Runs tests using in-memory SQLite (`phpunit.xml`); MySQL is not needed. The schedule feature tests cover Owner/Admin creation, scoping, Member denial/read-only API access, validation, safe deletion, daily/weekly/monthly generation, idempotency, template and occurrence isolation, deactivation, and existing authentication/authorization regression tests.

### Quality checks

```sh
vendor/bin/pint --test
vendor/bin/phpstan analyse --debug --memory-limit=1G
npm run check
npm run types:check
npm run build
composer validate --no-check-publish
```

These check PHP formatting, static analysis, frontend formatting/lint, TypeScript, production assets, and Composer manifest/lock consistency. The build may warn that optional `fontaine` is missing; this warning does not fail the build.

Historical Phase 2.3 results are recorded in Section J. The latest Phase 2.4.1 checks and event manual checklist are in Section L. Rerun after changing the checkout or environment.

For the Phase 2.4.0 event foundation tests specifically:

```sh
php artisan test --compact tests/Feature/EventFoundationTest.php
```

This covers schema constraints, relationships, and `EventPolicy` abilities. It uses the test-only in-memory SQLite database configured by `phpunit.xml`, not the MySQL database in `.env`.

## D. Existing authentication and role checks

### Browser: Fortify and dashboard

Use `http://localhost:8000` in a browser. Test `/register`, `/login`, `/email/verify`, `/forgot-password`, the reset URL in `storage/logs/laravel.log`, `/user/confirm-password`, `/settings/profile`, `/settings/security`, and `/settings/appearance`.

Exercise registration, login/logout, email verification/resend, password reset, password confirmation, profile update/deletion, password change, two-factor setup/challenge/recovery codes, and passkey setup/login. Email verification remains enabled for web dashboard access.

| Scenario                                             | Expected result                       | Actual result             | Status      |
| ---------------------------------------------------- | ------------------------------------- | ------------------------- | ----------- |
| Guest opens `/dashboard`                             | `302` redirect to login.              | Not exercised in this run | **NOT RUN** |
| Authenticated but unverified user opens `/dashboard` | `302` redirect to email verification. | Not exercised in this run | **NOT RUN** |
| Verified unassigned user opens `/dashboard`          | `403`.                                | Not exercised in this run | **NOT RUN** |
| Verified seeded Owner/Admin opens `/dashboard`       | `200`; access role/community shown.   | Not exercised in this run | **NOT RUN** |
| Member-only user opens `/dashboard` or `/schedules`  | `403`; Member is mobile-only.         | Not exercised in this run | **NOT RUN** |

### Role scope baseline

Roles are `users.is_super_admin` globally and `community_memberships.role` per community. For a Member test, create a local-only Member through Tinker after migrations/seeding:

```sh
php artisan tinker
```

```php
$community = App\Models\Community::where('name', 'Awurawurun Demo Community')->firstOrFail();
$member = App\Models\User::updateOrCreate(
    ['email' => 'mobile-member@awurawurun.test'],
    ['name' => 'Mobile Member', 'password' => 'MobileMemberPassword123!', 'email_verified_at' => now()]
);
$member->forceFill(['is_super_admin' => false])->save();
$community->memberships()->updateOrCreate(
    ['user_id' => $member->id],
    ['role' => App\Enums\CommunityRole::Member]
);
```

Use only in a local database. An Owner/Admin may create a second community through the service for cross-community tests:

```php
$owner = App\Models\User::where('email', 'owner@awurawurun.test')->firstOrFail();
$otherCommunity = app(App\Services\CommunityMembershipService::class)
    ->createCommunity('Local Scope Test', $owner);
```

`CommunityPolicy::viewMobile` should allow the Member in its own community and deny it in the second. There is no Community CRUD UI/API in this checkout.

For a local Super Admin browser test, create a separate test account first (for example, register `super-admin-local@awurawurun.test` through the browser), then set its global flag in Tinker:

```php
$superAdmin = App\Models\User::where('email', 'super-admin-local@awurawurun.test')->firstOrFail();
$superAdmin->forceFill(['is_super_admin' => true])->save();
```

Sign in as that account and check that the schedule create forms include all communities. To revoke the test flag after testing, set it back to `false` in Tinker. No Super Admin account is seeded.

## E. Phase 2.3 browser testing — one-time schedules

Sign in as the seeded Owner or Admin. The sidebar/header should show **Running Schedules** and **Recurring Schedules**. Schedule screens are scoped to the user's assigned Owner/Admin communities; Super Admin sees all communities.

1. Open `/schedules` and select **Create schedule**.
2. Select an allowed community; enter title, date, start time, timezone (for example `Asia/Jakarta`), and optional duration, location, coordinates, distance, difficulty, and description.
3. Save. Expect the dialog to close, the existing success notification to appear, and the refreshed schedule listing to show the new activity. The stored instant is UTC; the browser renders using the selected IANA timezone.
4. Edit a scheduled activity and verify changes persist.
5. Cancel an activity; confirm its status changes to `cancelled` and it remains visible in history.
6. Mark a scheduled activity completed; confirm it remains visible with `completed` status and is no longer editable.
7. Create a future one-time schedule and use **Delete**; confirm the confirmation prompt and deletion. Past, cancelled, completed, and generated occurrences should not show a delete action.
8. On `/schedules`, exercise search, community, status, `from`/`to`, upcoming/past/all filters, pagination, and the empty state.

### Schedule browser scenarios

| Scenario                                           | Expected result                                       | Actual / status | Notes                                               |
| -------------------------------------------------- | ----------------------------------------------------- | --------------- | --------------------------------------------------- |
| Owner creates schedule in own community            | Dialog closes, toast appears, new row appears in list | NOT RUN         | Use seeded Owner.                                   |
| Admin creates schedule in own community            | Same                                                  | NOT RUN         | Use seeded Admin.                                   |
| Owner/Admin edits scheduled activity               | Updated fields visible                                | NOT RUN         | Completed/cancelled rows are not editable.          |
| Cancel scheduled activity                          | Status `cancelled`; history retained                  | NOT RUN         | Confirm in detail and index.                        |
| Complete scheduled activity                        | Status `completed`; row retained                      | NOT RUN         |                                                     |
| Delete future one-time scheduled activity          | Row removed after confirmation                        | NOT RUN         | Only safe deletion case.                            |
| Delete past/cancelled/completed/generated activity | Denied; row retained                                  | NOT RUN         | UI omits delete action; direct request is rejected. |
| Search/date/status/community/period filters        | Only matching scoped rows; pagination works           | NOT RUN         |                                                     |
| Member/unassigned uses schedule admin page         | `403`                                                 | NOT RUN         | Member API read does not grant web access.          |
| Cross-community schedule ID URL                    | `403` for web access                                  | NOT RUN         | Try a schedule owned by a second community.         |

### Schedule UI interaction and responsive scenarios

| Scenario                                                              | Expected result                                                                                     | Actual result             | Status      |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------- | ----------- |
| Open Create schedule from `/schedules`                                | Centered dialog opens without leaving the listing                                                   | Not exercised in this run | **NOT RUN** |
| Close while idle using Cancel, close button, Escape, or outside click | Dialog closes and focus returns to Create schedule                                                  | Not exercised in this run | **NOT RUN** |
| Submit invalid values                                                 | Dialog stays open; submitted values remain; field errors appear beside their fields                 | Not exercised in this run | **NOT RUN** |
| Submit valid schedule                                                 | Dialog closes after success; existing toast appears; refreshed list includes the created schedule   | Not exercised in this run | **NOT RUN** |
| Attempt dismissal during submission                                   | Dialog stays open until the request finishes                                                        | Not exercised in this run | **NOT RUN** |
| Visit `/schedules/create` directly                                    | Existing standalone create form remains usable                                                      | Not exercised in this run | **NOT RUN** |
| Inspect schedule detail                                               | Date/time hierarchy, all information sections, status, and recurring context appear when applicable | Not exercised in this run | **NOT RUN** |
| Use Edit, Cancel, Complete, and Delete                                | Existing visibility rules, confirmation, and actions remain unchanged                               | Not exercised in this run | **NOT RUN** |
| Switch appearance light/dark                                          | Text, inputs, surfaces, borders, dialog, and badges remain readable in both                         | Not exercised in this run | **NOT RUN** |
| Resize desktop to mobile and keyboard through dialog                  | No horizontal overflow; fields scroll above persistent actions; focus and Escape behavior work      | Not exercised in this run | **NOT RUN** |

## F. Phase 2.3 browser testing — recurring schedules

### Create and inspect templates

1. Open `/recurring-schedules` and choose **Create recurring schedule**. Confirm the dialog opens without leaving the listing.
2. Choose community and frequency:
    - **Daily:** one occurrence per eligible local calendar date.
    - **Weekly:** choose one or more weekdays (Monday `1` through Sunday `7`).
    - **Monthly:** choose a day `1`–`31`; months without that date are skipped.
3. Enter the template title, local start time, IANA timezone, recurrence start date, optional end date, and optional activity details. Save.
4. Expect the dialog to close, a success toast, and the refreshed template listing. Open its detail page to inspect the generated occurrence list. A template and an occurrence are separate records/pages.
5. Use index filters for community, title, active state, recurrence frequency, and pagination.

### Recurring schedule UI scenarios

| Scenario                                   | Expected result                                                                                      | Actual result             | Status      |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------- | ----------- |
| Filter by Daily, Weekly, or Monthly        | Only templates with the selected recurrence frequency remain                                         | Not exercised in this run | **NOT RUN** |
| Inspect list recurrence summary            | Daily shows `Every day`; weekly shows weekday names; monthly shows the ordinal day                   | Not exercised in this run | **NOT RUN** |
| Open and close Create dialog               | Dialog opens from listing and closes using Cancel, close button, Escape, or outside click while idle | Not exercised in this run | **NOT RUN** |
| Select Daily                               | Weekday and day-of-month settings are hidden                                                         | Not exercised in this run | **NOT RUN** |
| Select Weekly                              | Weekday labels appear; selecting multiple weekdays is visually clear                                 | Not exercised in this run | **NOT RUN** |
| Select Monthly                             | Day selector appears with the skip explanation                                                       | Not exercised in this run | **NOT RUN** |
| Submit invalid template                    | Dialog stays open, values remain, and field validation messages appear                               | Not exercised in this run | **NOT RUN** |
| Submit valid template                      | Dialog closes, existing success toast appears, and refreshed listing includes template               | Not exercised in this run | **NOT RUN** |
| Edit from template detail                  | Edit dialog is prepopulated; successful update closes dialog and shows existing toast                | Not exercised in this run | **NOT RUN** |
| Deactivate a template                      | Confirmation appears; confirm deactivates while retaining generated occurrences                      | Not exercised in this run | **NOT RUN** |
| Activate an inactive template              | Existing activation behavior runs and status updates                                                 | Not exercised in this run | **NOT RUN** |
| Follow generated occurrence link           | Existing occurrence detail/management page opens; no fake aggregate/count is shown                   | Not exercised in this run | **NOT RUN** |
| Use standalone create/edit URLs            | Existing page routes remain available                                                                | Not exercised in this run | **NOT RUN** |
| Check dark/light, mobile, and keyboard use | Theme remains readable; no overflow; dialog fields scroll and footer stays available                 | Not exercised in this run | **NOT RUN** |

### Generation and edit/cancel behavior

1. Create a daily template starting today; inspect its generated rows. Default horizon is 30 calendar dates and can be configured with `SCHEDULE_GENERATION_HORIZON_DAYS`.
2. Run `php artisan schedules:generate-occurrences` twice. The second invocation must add no duplicate dates.
3. Create a weekly template for two weekdays and verify generated rows occur only on those weekdays.
4. Create a monthly template for day 31; verify months without day 31 contain no shifted occurrence.
5. Edit a template title/time/rule. Existing generated rows must keep their prior values. The new rule applies to future dates that have not generated.
6. Edit one scheduled occurrence. Its title/time/location changes; the template and sibling occurrences do not.
7. Cancel one occurrence. It becomes `cancelled`; sibling rows and template remain unchanged.
8. Deactivate a template. Future generation stops; existing rows remain. Run the generation command and verify no new rows for that inactive template.
9. Reactivate a template. Missing future occurrences are generated without duplicates.

### Recurrence manual scenarios

| Scenario                         | Expected result                                             | Actual / status | Notes                                                           |
| -------------------------------- | ----------------------------------------------------------- | --------------- | --------------------------------------------------------------- |
| Owner creates daily template     | Template plus up to 30 daily occurrences                    | NOT RUN         | Current app timezone stored per template; starts on local date. |
| Admin creates weekly template    | Template plus selected weekdays only                        | NOT RUN         | Select one or more weekdays.                                    |
| Monthly day 31                   | Skip months without day 31                                  | NOT RUN         | Does not roll forward.                                          |
| Missing weekly weekday list      | Form shows validation error; no template created            | NOT RUN         | Automated validation test exists.                               |
| Run generator twice              | No duplicates; unique template/date identity holds          | NOT RUN         | Automated idempotence test exists.                              |
| Change template after generation | Existing occurrences unchanged                              | NOT RUN         | Future ungenerated dates use current rule.                      |
| Deactivate template              | Existing rows/history retained; no new rows generated       | NOT RUN         |                                                                 |
| Reactivate template              | Missing horizon rows filled once                            | NOT RUN         |                                                                 |
| Edit one generated occurrence    | Only that scheduled row changes                             | NOT RUN         | Occurrence local date is fixed.                                 |
| Cancel one generated occurrence  | Only that row changes to `cancelled`                        | NOT RUN         | Sibling/template unchanged.                                     |
| Scheduler offline then resumed   | Forward horizon generated; missed past dates not backfilled | NOT RUN         | Start `schedule:work` locally or run command.                   |

## G. Mobile API Insomnia testing guide (`/api/v1`)

This step-by-step guide covers all **9 implemented mobile API endpoints** (documented in `docs/mobile-api-contract.md`). Schedule write endpoints, event mobile endpoints, registration, and attendance are **not** implemented and must not be tested here.

### G.1 Local environment setup

1. Open a terminal in the Laravel application directory:

```sh
cd /Users/mymac/Dev/Awurun/administrator
```

2. Confirm `.env` exists and points to your local MySQL server (`APP_URL=http://localhost:8000`, `DB_CONNECTION=mysql`, `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_DATABASE=awurawurun`). Never overwrite `.env` or share secrets.
3. Ensure your local MySQL server is running (for example via Homebrew `brew services start mysql` or your local MySQL app).
4. Verify migrations non-destructively (all 13 migrations should show `Ran`; run `php artisan migrate` only if any show `Pending` — **never** run `migrate:fresh` or `db:wipe`):

```sh
php artisan migrate:status
php artisan migrate
```

5. Seed the demo Owner and Admin accounts if they are not already present (idempotent, non-destructive):

```sh
php artisan db:seed
```

Seeded local credentials:

| Role  | Email                   | Password            |
| ----- | ----------------------- | ------------------- |
| Owner | `owner@awurawurun.test` | `OwnerPassword123!` |
| Admin | `admin@awurawurun.test` | `AdminPassword123!` |

6. Start the Laravel server on port `8000`:

```sh
php artisan serve
```

Expected output: `Server running on [http://127.0.0.1:8000]`. Keep this terminal running while testing in Insomnia.

### G.2 Insomnia collection & Base Environment setup

1. Open **Insomnia** and click **Create** → **Request Collection** → name it `Awurawurun Mobile API v1`.
2. In the left sidebar, click **Manage Environments** (or `Cmd+E` / `Ctrl+E`) and edit **Base Environment**.
3. Paste the following JSON into **Base Environment** and click **Done**:

```json
{
    "base_url": "http://localhost:8000/api/v1",
    "token": "",
    "community_id": "",
    "other_community_id": "",
    "schedule_id": "",
    "recurring_schedule_id": ""
}
```

4. When creating requests in Insomnia:
    - Reference variables using double curly braces, e.g. `{{ _.base_url }}/communities` (Insomnia also supports `{{ base_url }}` depending on version — type `{{` and pick the variable from Insomnia's autocomplete popup).
    - On **every** request, open the **Headers** tab and add `Accept` = `application/json`.
    - On protected requests, open the **Auth** tab, choose **Bearer Token**, and set **Token** to `{{ _.token }}` (or add header `Authorization` = `Bearer {{ _.token }}`).
    - After logging in (Request 1 below), copy the plaintext string from `data.token` into `token` inside **Base Environment**.

### G.3 Authentication test sequence (run in order)

#### Request 1 — Login

- **Method & URL:** `POST {{ _.base_url }}/auth/login`
- **Auth:** None
- **Headers:**
    - `Accept: application/json`
    - `Content-Type: application/json`
- **Body (JSON):**

```json
{
    "email": "owner@awurawurun.test",
    "password": "OwnerPassword123!",
    "device_name": "Insomnia Local Test"
}
```

- **Expected status:** `200 OK`
- **Expected response:** JSON with `"success": true`, `"message": "Login successful"`, `"data.user"` (including `community_memberships`), and `"data.token"` (format `<id>|<plaintext>`). No `password` or secret fields appear.
- **Next step:** Copy the full `"data.token"` string (including `<id>|`) into your Insomnia Base Environment `"token"` variable.

#### Request 2 — Current User (`/me`)

- **Method & URL:** `GET {{ _.base_url }}/me`
- **Auth:** Bearer Token `{{ _.token }}`
- **Headers:** `Accept: application/json`
- **Expected status:** `200 OK`
- **Verify:** `"success": true`, `"message": "Profile retrieved"`, `"data.user"` contains `id`, `name`, `email`, `is_super_admin`, `global_role`, and `community_memberships` with `community_id`, `community_name`, `role`, `joined_at`, and `community: { id, name }`. Archived communities are excluded and no sensitive fields (`password`, `two_factor_secret`, tokens) are returned.

#### Request 3 — Logout

- **Method & URL:** `POST {{ _.base_url }}/auth/logout`
- **Auth:** Bearer Token `{{ _.token }}`
- **Headers:** `Accept: application/json`
- **Expected status:** `200 OK`
- **Expected response:** `{"success": true, "message": "Logout successful", "data": null}`
- **Behavior:** Only the token sent in this header is deleted from `personal_access_tokens`; tokens issued to other devices remain valid.

#### Request 4 — Verify Token Revocation

- **Method & URL:** Repeat `GET {{ _.base_url }}/me` with the **same revoked token** still in `{{ _.token }}`.
- **Expected status:** `401 Unauthorized`
- **Expected response:** `{"success": false, "message": "Unauthenticated", "errors": null}`
- **Next step:** Run **Request 1 (Login)** again and paste the new token into `{{ _.token }}` before running Community and Schedule requests below.

### G.4 Community Discovery API tests

#### Request 5 — List My Communities

- **Method & URL:** `GET {{ _.base_url }}/communities`
- **Auth:** Bearer Token `{{ _.token }}`
- **Headers:** `Accept: application/json`
- **Optional Query Parameters:**
    - `search` — partial match on community name (e.g. `search=Demo`)
    - `page` — page number (`>= 1`)
    - `per_page` — page size (`1`–`50`, default `15`)
- **Expected status:** `200 OK`
- **Example success response:**

```json
{
    "data": [
        {
            "id": 1,
            "name": "Awurawurun Demo Community",
            "description": null,
            "members_count": 3,
            "membership": {
                "role": "owner",
                "joined_at": "2026-12-12T12:24:30+00:00"
            },
            "created_at": "2026-12-12T12:24:30+00:00",
            "updated_at": "2026-12-12T12:24:30+00:00"
        }
    ],
    "links": {
        "first": "http://localhost:8000/api/v1/communities?page=1",
        "last": "http://localhost:8000/api/v1/communities?page=1",
        "prev": null,
        "next": null
    },
    "meta": {
        "current_page": 1,
        "per_page": 15,
        "total": 1
    },
    "success": true,
    "message": "Communities retrieved."
}
```

- **Verify:** Only active communities the user belongs to appear (archived communities are omitted); `membership.role` and `membership.joined_at` match the user's membership; no private data of other users is exposed.
- **Expected errors:** `401` without valid token; `422` for `per_page=51` or `page=0`; `405` on `POST {{ _.base_url }}/communities`.
- **Next step:** Copy `data[0].id` (e.g. `1`) into your Insomnia Base Environment `"community_id"` variable.

#### Request 6 — Community Details

- **Method & URL:** `GET {{ _.base_url }}/communities/{{ _.community_id }}`
- **Auth:** Bearer Token `{{ _.token }}`
- **Headers:** `Accept: application/json`
- **Expected status:** `200 OK`
- **Example success response:**

```json
{
    "data": {
        "id": 1,
        "name": "Awurawurun Demo Community",
        "description": null,
        "members_count": 3,
        "membership": {
            "role": "owner",
            "joined_at": "2026-12-12T12:24:30+00:00"
        },
        "created_at": "2026-12-12T12:24:30+00:00",
        "updated_at": "2026-12-12T12:24:30+00:00"
    },
    "success": true,
    "message": "Community retrieved."
}
```

- **Verify:** Community details, `members_count`, and `membership` match the selected community.
- **Expected errors:** `401` without valid token; `403` for a community you do not belong to; `404` for a non-existent or archived community ID.

### G.5 Running Schedule & Recurring Schedule API tests

All four endpoints require `Accept: application/json` and `Authorization: Bearer {{ _.token }}`. No request body is used; write methods (`POST`/`PUT`/`PATCH`/`DELETE`) return `405 Method not allowed`.

#### Request 7 — List Community Running Schedules

- **Method & URL:** `GET {{ _.base_url }}/communities/{{ _.community_id }}/schedules`
- **Supported Query Parameters:**
    - `from` (`YYYY-MM-DD`) and `to` (`YYYY-MM-DD`, must be `>= from`)
    - `status` (`scheduled` | `cancelled` | `completed`)
    - `period` (`upcoming` | `past` | `all`)
    - `search` (partial match on schedule title, max 100 chars)
    - `page` (`>= 1`; fixed `20` items per page)
- **Expected status:** `200 OK` with `"success": true`, `"message": "Schedules retrieved."`, paginated `data`, `links`, and `meta`.
- **Next step:** Copy a schedule's `id` from `data[0].id` into Base Environment `"schedule_id"`.

#### Request 8 — Running Schedule Detail

- **Method & URL:** `GET {{ _.base_url }}/communities/{{ _.community_id }}/schedules/{{ _.schedule_id }}`
- **Expected status:** `200 OK` with `"success": true`, `"message": "Schedule retrieved."`, and single schedule object under `data`.

#### Request 9 — List Community Recurring Schedules

- **Method & URL:** `GET {{ _.base_url }}/communities/{{ _.community_id }}/recurring-schedules`
- **Supported Query Parameters:**
    - `active` (`0` | `1` — honored for Owner/Admin/Super Admin; ignored for Member, who always sees active templates only)
    - `search` (partial match on template title, max 100 chars)
    - `page` (`>= 1`; fixed `20` items per page)
- **Expected status:** `200 OK` with `"success": true`, `"message": "Recurring schedules retrieved."`, paginated `data`, `links`, and `meta`.
- **Next step:** Copy a template's `id` from `data[0].id` into Base Environment `"recurring_schedule_id"`.

#### Request 10 — Recurring Schedule Detail

- **Method & URL:** `GET {{ _.base_url }}/communities/{{ _.community_id }}/recurring-schedules/{{ _.recurring_schedule_id }}`
- **Expected status:** `200 OK` with `"success": true`, `"message": "Recurring schedule retrieved."`, and single recurring template object under `data`.

### G.6 Role-based authorization & negative tests

#### Safe local test-account setup (non-destructive Tinker)

`RoleDemoSeeder` seeds `owner@awurawurun.test` and `admin@awurawurun.test` in Community #1 only. To test Member, Unassigned, and cross-community isolation locally without touching production data, run:

```sh
php artisan tinker
```

```php
use App\Enums\CommunityRole;
use App\Models\Community;
use App\Models\User;
use App\Services\CommunityMembershipService;

$community1 = Community::where('name', 'Awurawurun Demo Community')->firstOrFail();

$member = User::updateOrCreate(
    ['email' => 'member@awurawurun.test'],
    ['name' => 'Demo Member', 'password' => 'MemberPassword123!', 'email_verified_at' => now()]
);
$member->forceFill(['is_super_admin' => false])->save();
$community1->memberships()->updateOrCreate(['user_id' => $member->id], ['role' => CommunityRole::Member]);

$unassigned = User::updateOrCreate(
    ['email' => 'unassigned@awurawurun.test'],
    ['name' => 'Unassigned Runner', 'password' => 'UnassignedPassword123!', 'email_verified_at' => now()]
);
$unassigned->forceFill(['is_super_admin' => false])->save();

$owner2 = User::updateOrCreate(
    ['email' => 'owner2@awurawurun.test'],
    ['name' => 'Second Community Owner', 'password' => 'Owner2Password123!', 'email_verified_at' => now()]
);
$owner2->forceFill(['is_super_admin' => false])->save();

$community2 = Community::where('name', 'Coastal QA Community')->first()
    ?? app(CommunityMembershipService::class)->createCommunity('Coastal QA Community', $owner2);

echo "Community #1 ID: {$community1->id}, Community #2 ID: {$community2->id}\n";
```

Store Community #2's ID in Insomnia's `"other_community_id"` variable. Switch tokens by re-running **Request 1 (Login)** with each account (`owner@awurawurun.test`, `admin@awurawurun.test`, `member@awurawurun.test`, `unassigned@awurawurun.test`) and pasting the new token into `"token"`.

#### Status code distinction (`401` vs `403` vs `404`)

- **`401 Unauthorized`:** Missing, malformed, or revoked bearer token (or wrong login credentials).
- **`403 Forbidden`:** Valid token, but the user does not belong to the target community in the URL (cross-community or unassigned access).
- **`404 Not found`:** Valid token and authorized community, but the resource does not exist, the community is archived, the schedule ID belongs to a different community, or a Member requested an inactive recurring template.

#### Negative & role scenarios

| Scenario                                    | Token / Setup                                | Request                                                                   | Expected status & body                               | Status      |
| ------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------- | ----------- |
| Missing token                               | Auth = None                                  | `GET {{ _.base_url }}/communities`                                        | `401`, `message: "Unauthenticated"`                  | **NOT RUN** |
| Invalid or revoked token                    | `token = "bad-token"`                        | `GET {{ _.base_url }}/me`                                                 | `401`, `message: "Unauthenticated"`                  | **NOT RUN** |
| Wrong password on login                     | Public                                       | `POST {{ _.base_url }}/auth/login`                                        | `401`, `message: "Invalid credentials"`              | **NOT RUN** |
| Missing login fields                        | Public, body `{}`                            | `POST {{ _.base_url }}/auth/login`                                        | `422`, errors for `email`, `password`, `device_name` | **NOT RUN** |
| Login throttling                            | 6 failed logins in 1 min                     | `POST {{ _.base_url }}/auth/login`                                        | `429`, `message: "Too Many Attempts."`               | **NOT RUN** |
| Unassigned user lists communities           | `unassigned@awurawurun.test`                 | `GET {{ _.base_url }}/communities`                                        | `200`, empty `data: []`, `meta.total: 0`             | **NOT RUN** |
| Unassigned user opens community             | `unassigned@awurawurun.test`                 | `GET {{ _.base_url }}/communities/{{ _.community_id }}`                   | `403`, `message: "Forbidden"`                        | **NOT RUN** |
| Member reads own community & schedules      | `member@awurawurun.test`                     | `GET /communities/{{ _.community_id }}` & `/schedules`                    | `200` with `membership.role: "member"`               | **NOT RUN** |
| Member cross-community isolation            | `member@awurawurun.test`                     | `GET /communities/{{ _.other_community_id }}` & `/schedules`              | `403`, `message: "Forbidden"`                        | **NOT RUN** |
| Cross-community schedule ID substitution    | `owner@awurawurun.test`                      | `GET /communities/{{ _.community_id }}/schedules/<community2ScheduleId>`  | `404`, `message: "Not found"`                        | **NOT RUN** |
| Member requests inactive recurring template | `member@awurawurun.test`                     | `GET /communities/{{ _.community_id }}/recurring-schedules/<inactiveId>`  | `404`, `message: "Not found"`                        | **NOT RUN** |
| Archived community hidden from mobile API   | Owner token after archiving a test community | `GET /communities` (omitted) & `GET /communities/<archivedId>`            | Excluded from list; `404` on detail & schedules      | **NOT RUN** |
| Invalid pagination / filter params          | Any valid token                              | `GET /communities?per_page=51` or `/schedules?status=bad`                 | `422`, `message: "Validation failed"`                | **NOT RUN** |
| Unsupported write method                    | Any valid token                              | `POST /communities` or `POST /communities/{{ _.community_id }}/schedules` | `405`, `message: "Method not allowed"`               | **NOT RUN** |

### G.7 Insomnia manual test checklist

Mark each box only after executing the request in Insomnia (current status for all manual items: **NOT RUN**):

#### Authentication

- [ ] (`NOT RUN`) `POST /auth/login` succeeds (`200`) and returns `data.user` + plaintext `data.token`
- [ ] (`NOT RUN`) `POST /auth/login` rejects invalid credentials (`401`) and missing fields (`422`)
- [ ] (`NOT RUN`) `POST /auth/login` throttles on the 6th rapid attempt (`429`)
- [ ] (`NOT RUN`) `GET /me` returns safe profile & active `community_memberships` (`200`)
- [ ] (`NOT RUN`) `GET /me` rejects missing/invalid token (`401`)

#### Community discovery

- [ ] (`NOT RUN`) `GET /communities` returns only authenticated user's active communities with `membership.role` and `joined_at`
- [ ] (`NOT RUN`) `GET /communities` excludes archived communities and supports `search`, `page`, and `per_page`
- [ ] (`NOT RUN`) `GET /communities/{{ _.community_id }}` returns community details (`200`) for active member

#### Schedule retrieval

- [ ] (`NOT RUN`) `GET /communities/{{ _.community_id }}/schedules` returns paginated schedules (`200`)
- [ ] (`NOT RUN`) `GET /communities/{{ _.community_id }}/schedules/{{ _.schedule_id }}` returns schedule details (`200`)

#### Recurring schedule retrieval

- [ ] (`NOT RUN`) `GET /communities/{{ _.community_id }}/recurring-schedules` returns paginated templates (`200`)
- [ ] (`NOT RUN`) `GET /communities/{{ _.community_id }}/recurring-schedules/{{ _.recurring_schedule_id }}` returns template details (`200`)
- [ ] (`NOT RUN`) Member receives active recurring templates only (`404` for inactive); Owner/Admin sees both

#### Pagination and filtering

- [ ] (`NOT RUN`) Community `per_page=1` / `page=2` and invalid `per_page=51` (`422`) behave as documented
- [ ] (`NOT RUN`) Schedule `from`, `to`, `status`, `period`, `search`, and invalid `status=bad` (`422`) behave as documented

#### Role authorization & cross-community isolation

- [ ] (`NOT RUN`) Owner, Admin, and Member tokens all access their own active community & schedules
- [ ] (`NOT RUN`) Unassigned user gets empty `GET /communities` (`200`) and `403` on community detail/schedules
- [ ] (`NOT RUN`) Foreign community ID returns `403`; mismatched schedule ID under valid community returns `404`
- [ ] (`NOT RUN`) Unsupported write calls (`POST`) return `405`

#### Logout and token revocation

- [ ] (`NOT RUN`) `POST /auth/logout` returns `200` and revokes the current token
- [ ] (`NOT RUN`) Reusing the revoked token on `GET /me` returns `401`, while a second device token stays valid

## H. Phase 2.2 and cross-community status

Phase 2.2 Community & Member Management is implemented in this checkout as of 2026-12-17 (see Section O below for web QA scenarios and Section G above for Mobile API community discovery tests). Automated Phase 2.1 policies (`tests/Feature/Authorization/RoleAuthorizationTest.php`), Phase 2.2 management (`tests/Feature/CommunityManagementTest.php`), Phase 2.3 schedules (`tests/Feature/ScheduleManagementTest.php`), and Mobile API discovery (`tests/Feature/Api/V1/CommunityDiscoveryApiTest.php`) all pass.

## I. Troubleshooting and limitations

- **Database connection failure:** verify MySQL is running and `.env` host, port, database, username, and password are correct. `php artisan migrate:status` is read-only.
- **Migration error:** read the first SQL error and check the target database. Do not use destructive reset commands.
- **Scheduler listing fails on local DB cache:** `schedule:list` may use the configured database cache store. For a read-only local inspection, run `CACHE_STORE=array php artisan schedule:list`. The scheduled event still requires a working configured cache/database store at runtime.
- **Missing application key:** run `php artisan key:generate` only when `APP_KEY` is blank.
- **Composer/Sanctum unavailable:** run `composer install`; confirm with `composer show laravel/sanctum`.
- **NPM error:** use the supported Node version and run `npm install` from this project root.
- **Build warning:** missing optional `fontaine` only warns during current build.
- **Authentication/session issue:** use a browser host matching `APP_URL`, allow cookies, and use browser sessions for Fortify. Insomnia uses Sanctum bearer tokens.
- **Email not received:** with `MAIL_MAILER=log`, inspect `storage/logs/laravel.log`; external email is not sent.

## J. Results checklist

Historical results from the Phase 2.3 UI verification run dated 2026-12-14. Update manual statuses only after actually running each scenario. The current Phase 2.4.0 checks are recorded in Section K.

| Automated check          | Status      | Actual result                                                                                       |
| ------------------------ | ----------- | --------------------------------------------------------------------------------------------------- |
| Laravel test suite       | **PASS**    | `php artisan test --compact`: 79 tests, 328 assertions.                                             |
| Schedule feature tests   | **PASS**    | 17 tests, 76 assertions (included in total).                                                        |
| Pint                     | **PASS**    | `vendor/bin/pint --test`.                                                                           |
| PHPStan                  | **PASS**    | 0 errors.                                                                                           |
| Frontend formatting/lint | **PASS**    | `npm run check`: 84 files formatted; 75 files linted with no warnings/errors.                       |
| TypeScript               | **PASS**    | `npm run types:check`.                                                                              |
| Production build         | **PASS**    | `npm run build`; optional `fontaine` warning only.                                                  |
| Composer validation      | **PASS**    | `composer validate --no-check-publish`.                                                             |
| PHP syntax scan          | **PASS**    | App, routes, migrations, and tests parsed without syntax errors.                                    |
| Route registration       | **PASS**    | 4 schedule API reads and all web schedule routes registered.                                        |
| Scheduler registration   | **PASS**    | `CACHE_STORE=array php artisan schedule:list` shows daily 00:05 command.                            |
| Disposable SQLite setup  | **PASS**    | Migrations and demo seeder ran in temporary SQLite database; file removed after setup.              |
| MySQL migration status   | **BLOCKED** | `SQLSTATE[HY000] [2002] Operation not permitted` at `127.0.0.1:3306`; no MySQL migrations executed. |
| Browser server startup   | **BLOCKED** | `php artisan serve --host=127.0.0.1 --port=8017` failed to bind (`Operation not permitted`).        |

| Manual scenario                            | Expected result                                                                          | Actual result                | Status             | Notes                                                                       |
| ------------------------------------------ | ---------------------------------------------------------------------------------------- | ---------------------------- | ------------------ | --------------------------------------------------------------------------- |
| Fortify browser authentication/settings    | Existing login, registration, verification, reset, 2FA, passkeys, and settings work      | Not exercised in this run    | **NOT RUN**        | Developer setup required.                                                   |
| Dashboard role access                      | Super Admin/Owner/Admin `200`; guest/unverified redirects; Member/unassigned `403`       | Not exercised in this run    | **NOT RUN**        | Automated regression coverage exists.                                       |
| One-time schedule browser workflow         | Create/edit/cancel/complete/delete under stated safeguards                               | Not exercised in this run    | **NOT RUN**        |                                                                             |
| Recurring schedule browser workflow        | Filters, recurrence summaries, create/edit dialogs, activation, and generated links work | Not exercised in this run    | **NOT RUN**        | Browser server startup was blocked.                                         |
| Scheduler live execution                   | Daily event generates missing forward occurrences                                        | Not exercised in this run    | **NOT RUN**        | Command and idempotence are automated-tested.                               |
| Insomnia login and schedule reads          | Sanctum token permits scoped GET routes                                                  | Not exercised in this run    | **NOT RUN**        |                                                                             |
| API negative authorization cases           | `401`, `403`, `404`, `405`, or `422` as listed                                           | Not exercised in this run    | **NOT RUN**        |                                                                             |
| Schedule create/detail UI                  | Modal, validation persistence, detail hierarchy, and retained actions work               | Not exercised in this run    | **NOT RUN**        | Browser server startup was blocked.                                         |
| Schedule UI theme/responsive/accessibility | Both themes, mobile layout, keyboard focus, Escape, and no overflow                      | Not exercised in this run    | **NOT RUN**        | Browser server startup was blocked.                                         |
| MySQL migration/application                | Schedule migrations apply safely to configured MySQL                                     | Connection attempt blocked   | **BLOCKED**        | Do not proceed until MySQL is available and target DB confirmed.            |
| Phase 2.2 browser/API community workflows  | Community CRUD and member management                                                     | Feature absent from checkout | **NOT APPLICABLE** | Developer reports verified elsewhere; no relevant source routes/pages here. |

## K. Phase 2.4.0 Event foundation checks (historical)

This milestone adds only the `events` table, `Event` model/status enum, model relationships, and `EventPolicy`. It does not provide event web pages, CRUD controllers, web routes, API endpoints, poster upload, publication actions, or registration. Consequently, event behavior is verified through database and policy tests, not browser or Insomnia requests.

### Automated scenarios

| Scenario                                       | Expected result                                       | Actual result (2026-12-14) | Status   |
| ---------------------------------------------- | ----------------------------------------------------- | -------------------------- | -------- |
| Create event with valid community              | Event persists with `draft` default                   | Passed in feature test     | **PASS** |
| Create event with missing/invalid community ID | Foreign key rejects insert                            | Passed in feature test     | **PASS** |
| Duplicate slug within one community            | Unique constraint rejects duplicate                   | Passed in feature test     | **PASS** |
| Reuse slug in another community                | Insert succeeds                                       | Passed in feature test     | **PASS** |
| Delete community that owns an event            | Restrictive foreign key prevents deletion             | Passed in feature test     | **PASS** |
| Delete creator user                            | Event remains and `created_by` becomes null           | Passed in feature test     | **PASS** |
| Event/community/creator inverse relations      | All relationships resolve to their records            | Passed in feature test     | **PASS** |
| Super Admin policy access                      | All event abilities allow global access               | Passed in feature test     | **PASS** |
| Owner/Admin policy scope                       | Allowed in assigned community, denied cross-community | Passed in feature test     | **PASS** |
| Member/unassigned policy access                | Event abilities denied                                | Passed in feature test     | **PASS** |

Run the focused suite with `php artisan test --compact tests/Feature/EventFoundationTest.php` (actual result: 8 tests, 47 assertions, **PASS**). The complete suite result is 87 tests and 375 assertions, **PASS**.

### Migration and quality results

| Check                                     | Expected result                                        | Actual result                                                                                      | Status             |
| ----------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ------------------ |
| Full migration chain on disposable SQLite | Every migration completes without error                | All migrations, including `2026_12_14_000000_create_events_table`, completed; temporary DB removed | **PASS**           |
| Configured MySQL migration status         | Connect to configured MySQL and report migration state | `SQLSTATE[HY000] [2002] Operation not permitted` at `127.0.0.1:3306`; no MySQL migration ran       | **BLOCKED**        |
| Pint                                      | No formatting violations                               | `vendor/bin/pint --test` passed                                                                    | **PASS**           |
| PHPStan                                   | No static-analysis errors                              | `vendor/bin/phpstan analyse --debug --memory-limit=1G`: 0 errors                                   | **PASS**           |
| PHP syntax                                | All app, migration, and feature-test PHP parses        | `php -l` scan completed without syntax errors                                                      | **PASS**           |
| Composer validation                       | Manifest and lockfile valid                            | `composer validate --no-check-publish` passed                                                      | **PASS**           |
| Frontend check/typecheck/build            | No frontend regressions                                | Not run; this backend-only phase changed no frontend files                                         | **NOT APPLICABLE** |

### Manual scope and next-step scenarios

| Scenario                                                        | Expected result                                           | Actual result                              | Status             | Notes                                                                                                                                                   |
| --------------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Event browser management                                        | No event management page exists in Phase 2.4.0            | No event routes or UI were added           | **NOT APPLICABLE** | UI belongs to a later approved milestone.                                                                                                               |
| Event API/Insomnia                                              | No event endpoint exists in Phase 2.4.0                   | No event API routes were added             | **NOT APPLICABLE** | Do not invent requests for Insomnia.                                                                                                                    |
| Apply migration to project MySQL database                       | Additive migration succeeds and matches expected schema   | Not run; local MySQL connection is blocked | **BLOCKED**        | Developer should check `.env`, confirm target DB, and back up shared data before running `php artisan migrate`. Never use `migrate:fresh` or `db:wipe`. |
| UTC/time ordering, registration-period, and capacity validation | Future request/service rejects invalid event data         | Not implemented                            | **NOT RUN**        | No event authoring layer exists yet.                                                                                                                    |
| Poster required before publish                                  | Future publication action refuses events without a poster | Not implemented                            | **NOT RUN**        | `publish` is only a policy ability; no lifecycle action exists.                                                                                         |

The event timestamps and timezone columns alone do not enforce cross-field rules. Phase 2.4.1 adds request/service validation; current event checks are in Section L.

## L. Phase 2.4.1 Event Management checks

The module adds authenticated Inertia web management only. There are **no event API endpoints** to test in Insomnia. The existing `events` schema is reused; this milestone added no migration. Feature tests use the test SQLite database. MySQL status was attempted read-only and was blocked at `127.0.0.1:3306` (`Operation not permitted`); no project database migration was run.

### Automated results (2026-12-14)

| Check                 | Expected result                                                | Actual result                                                                                | Status      |
| --------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------- |
| Event feature tests   | CRUD, policies, lifecycle, timezone, posters, and filters pass | `php artisan test --compact tests/Feature/EventManagementTest.php`: 19 tests, 105 assertions | **PASS**    |
| Full Laravel suite    | Existing modules remain green                                  | `php artisan test --compact`: 106 tests, 480 assertions                                      | **PASS**    |
| Pint                  | PHP style clean                                                | `vendor/bin/pint --test` passed                                                              | **PASS**    |
| PHPStan               | No static errors                                               | `vendor/bin/phpstan analyse --debug --memory-limit=1G`: 0 errors                             | **PASS**    |
| Frontend format/lint  | No frontend warnings/errors                                    | `npm run check`: 88 files formatted; 79 files linted, no warnings/errors                     | **PASS**    |
| TypeScript            | No type errors                                                 | `npm run types:check` passed                                                                 | **PASS**    |
| Production build      | Production assets generated                                    | `npm run build` passed; optional `fontaine` warning only                                     | **PASS**    |
| Composer validation   | Manifest valid                                                 | `composer validate --no-check-publish` passed                                                | **PASS**    |
| Route registration    | Event web routes exist and no event API route is fabricated    | `php artisan route:list --path=events`: 10 web routes                                        | **PASS**    |
| MySQL migration state | Connect to the configured MySQL database read-only             | Port 3306 operation denied; no migration executed                                            | **BLOCKED** |

### Event browser scenarios

Use a Super Admin or Owner/Admin assigned to a community. Start Laravel and Vite using Section B. Visit `http://localhost:8000/events`.

| Scenario                 | Steps                                                                                                                   | Expected result                                                                                                 | Actual result                                                                                                                 | Status                             |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Listing and filters      | Search title; apply community, Draft/Published/Cancelled/Completed, and date filters; paginate                          | Results reflect filters and only authorized communities                                                         | On 2026-12-14, opened `/events`; applied community and Published filters. The existing `hehenak` event remained listed.       | **PASS** (spot-check)              |
| Create Draft             | Select a permitted community; fill title, dates, timezone, location; optionally upload JPEG/PNG/WebP; save              | Draft appears in list/detail with generated community-unique slug and local dates rendered in selected timezone | Create dialog opened and fields rendered; no valid submission was made.                                                       | **NOT RUN**                        |
| Validation               | Try blank title/location, invalid timezone, end before start, only one coordinate, invalid capacity, bad/oversized file | Inline field errors; no event or broken file reference                                                          | Empty form submit showed Safari's native required-field prompt; request/server validation and other cases were not exercised. | **NOT RUN**                        |
| Timezone display         | Create an event in `Asia/Jakarta`, inspect detail                                                                       | Displayed date/time matches the submitted local wall time; persisted instant is UTC                             | Existing detail showed local date/time and `Asia/Jakarta`; no new event or stored UTC value was checked.                      | **PASS** (display spot-check only) |
| Publish without poster   | Open Draft detail without poster; select Publish                                                                        | Publication is rejected, event stays Draft, poster error shown                                                  | Not performed                                                                                                                 | **NOT RUN**                        |
| Publish with poster      | Upload valid poster, save, publish                                                                                      | Status becomes Published; `published_at` set; poster remains available                                          | Not performed                                                                                                                 | **NOT RUN**                        |
| Repeat publish           | Publish an already Published event if action remains available                                                          | No lifecycle change and original `published_at` is preserved                                                    | Not performed                                                                                                                 | **NOT RUN**                        |
| Edit/replace poster      | Edit Draft or Published event, replace image, save                                                                      | New poster displays; previous stored image is removed after successful save                                     | Not performed                                                                                                                 | **NOT RUN**                        |
| Poster removal           | Remove poster from Draft; then try for Published                                                                        | Draft can be saved without poster; Published event cannot lose its poster                                       | Not performed                                                                                                                 | **NOT RUN**                        |
| Cancel event             | Confirm cancellation on a Published event                                                                               | Status becomes Cancelled; details and poster remain; regular edit is denied                                     | Not performed                                                                                                                 | **NOT RUN**                        |
| Complete event           | Confirm completion on a Published event                                                                                 | Status becomes Completed; details and poster remain; regular edit is denied                                     | Not performed                                                                                                                 | **NOT RUN**                        |
| Delete Draft             | Confirm deletion                                                                                                        | Draft and associated poster are removed                                                                         | Not performed                                                                                                                 | **NOT RUN**                        |
| Terminal actions         | Inspect Cancelled/Completed detail and try direct edit/delete URLs                                                      | Invalid actions are absent/denied; terminal records/posters remain                                              | Not performed                                                                                                                 | **NOT RUN**                        |
| Authorization            | Try as Member/unassigned, and substitute another community's event ID as Owner/Admin                                    | Member/unassigned denied; cross-community event is forbidden; Super Admin can access globally                   | Only the already-authenticated Demo Admin session was used.                                                                   | **NOT RUN**                        |
| Theme and responsiveness | Check light/dark appearance and narrow/mobile viewport                                                                  | Semantic contrast, usable form/list/detail, no horizontal overflow                                              | Not performed                                                                                                                 | **NOT RUN**                        |
| Keyboard/accessibility   | Navigate modal, Escape, close/cancel, tab through controls                                                              | Labels and focus are usable; processing prevents accidental close                                               | Not performed                                                                                                                 | **NOT RUN**                        |

### Browser spot-check actually performed (2026-12-14)

The developer had the local application open and authorized a manual browser check. The Events listing loaded at `http://localhost:8000/events`; the community and status filters narrowed the list; the existing `hehenak` event's detail page showed its published status, poster, event date/time, `Asia/Jakarta`, location, registration dates, capacity, description, and record details. The edit page loaded with existing field values and the poster preview. No event was created, edited, published, cancelled, completed, or deleted. A blank create form was submitted only far enough to trigger the browser's native required-field prompt; after the dialog did not close through the attempted accessibility actions, the page was reloaded. No database changes were made by this browser spot-check.

This is a partial manual smoke check, not completion of the lifecycle, upload, permission matrix, light theme, mobile viewport, or keyboard/accessibility checklist. Browser visual inspection was in the currently selected theme only.

### Poster and route notes

- Poster uploads use the configured private `local` disk and server-generated names. The database contains only the relative `poster_path`.
- Poster display uses `GET /events/{event}/poster`, protected by the event view policy. It returns `404` when the file is missing. No public/mobile poster route exists.
- All event routes use the existing authenticated, verified dashboard middleware plus EventPolicy/community authorization.
- Lifecycle transitions are Draft → Published → Cancelled or Completed. Only Draft can be deleted. Published events may be edited while retaining a poster. Cancelled and Completed are read-only in regular edit workflow.
- The route list includes `GET /events`, `POST /events`, `GET /events/{event}`, `GET /events/{event}/edit`, `PUT /events/{event}`, `DELETE /events/{event}`, and `PATCH /events/{event}/publish|cancel|complete`, plus protected poster GET.

### Insomnia

There are no Phase 2.4.1 event REST endpoints. Do not send event requests to Insomnia or infer a mobile API from these web routes. Use a browser session for the dashboard. The existing Sanctum auth and schedule read endpoints remain documented in Section G.

## M. Phase 2.5.0 audit and proposed test plan (design only)

**Reviewed:** 2026-12-14. This section records inspected source and a proposed schema; it is not an implementation report. No registration or attendance migration, model, service, route, or test exists in this checkout.

### Audit findings

- `events` already contains nullable `registration_starts_at`, `registration_ends_at`, and `capacity`; `EventStatus` is a PHP enum stored in a string column. The Event model has only community and creator relations.
- `CommunityMembership` has one `(community_id, user_id)` row with role `owner`, `admin`, or `member`; it has no active/deleted flag. `CommunityPolicy::viewMobile` permits any existing membership. Event management authorization uses the community-scoped `EventPolicy` and the global Super Admin `Gate::before` hook.
- No registration, attendance, check-in, event API, or event participant UI implementation was found. The API convention is Sanctum auth, JSON `{success,message,data/errors}` responses, and API exception statuses `401/403/404/405/422`.
- Event community deletion is restricted; event creators are set null on user deletion. Existing tests use in-memory SQLite. The agent could not query MySQL (`SQLSTATE[HY000] [2002] Operation not permitted` at `127.0.0.1:3306`); the developer later provided local output showing all current migrations as `Ran` and `php artisan migrate` as `Nothing to migrate`. No migration ran from the agent.
- The checkout has no `.git` metadata, so an uncommitted-change diff is unavailable. Inspected application files and both documentation files directly.

### Proposed additive schema — pending approval

Use two ordered additive migrations (do not edit existing migrations): create `event_registrations` after `events`, then `event_attendances` after registrations. Roll back by dropping attendance first, then registrations.

1. `event_registrations`: one row per registration attempt, with `event_id`, nullable `user_id`, `status` (`registered` or `cancelled`), `registered_at`, nullable `cancelled_at`, timestamps, and a nullable generated `active_user_id` equal to `user_id` only while registered. Add unique `(event_id, active_user_id)` to enforce one active attempt while allowing multiple cancelled historical attempts. Add `(event_id, status)` and `(user_id, status)` indexes. Event deletion is restricted; deleted user references are nulled to preserve/anonymize history.
2. `event_attendances`: one row created only on successful check-in, with unique restrictive `event_registration_id`, `checked_in_at`, nullable `checked_in_by` referencing users with `nullOnDelete`, timestamps. No row means not checked in; the unique key prevents duplicate check-in. Restrict deletion of referenced registration rows.

Relationships proposed: Event has many registrations; User has many registrations; registration belongs to Event and User, and has one attendance; attendance belongs to registration and checking-in user. Do not duplicate Community registration relations—traverse its existing events relation.

Registration checks current community membership when the attempt is created. Removing that membership later does not automatically delete history; whether it invalidates check-in is still a product decision.

Registration requires an eligible published event, current community membership, a registration window that has opened/not closed when corresponding bounds exist, and available capacity (`null` is unlimited). Boundaries are proposed inclusive. Re-registration creates a new attempt after cancellation; it does not overwrite history. Capacity counts `registered` attempts only. Check-in requires a registered attempt and an authorized community administrator or Super Admin; proposed event-state rule allows Published or Completed events and denies Draft/Cancelled.

### Proposed capacity and authorization test plan

| Scenario                              | Expected result                                                                                                            | Actual result                                                          | Status      |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------- |
| Eligible registration                 | A current community member may create a registered attempt for a published event within its configured window.             | Not implemented                                                        | **NOT RUN** |
| Registration model relationships      | Event, user, registration, attendance, and checking-in user inverse relations resolve.                                     | Not implemented                                                        | **NOT RUN** |
| Draft/cancelled/completed event       | Registration is rejected.                                                                                                  | Not implemented                                                        | **NOT RUN** |
| Registration period boundary          | Before configured start or after configured end is rejected; exact boundary behavior follows the approved rule.            | Not implemented                                                        | **NOT RUN** |
| Capacity unset                        | Registration succeeds without a limit.                                                                                     | Not implemented                                                        | **NOT RUN** |
| Capacity reached                      | Further registration is rejected without creating an attempt.                                                              | Not implemented                                                        | **NOT RUN** |
| Duplicate active attempt              | Unique constraint/service rejects a second active attempt for the same member and event.                                   | Not implemented                                                        | **NOT RUN** |
| Cancel and re-register                | Prior cancelled attempt remains; new registered attempt is created if still eligible.                                      | Not implemented                                                        | **NOT RUN** |
| Cancellation frees capacity           | Active count decreases; another eligible registration can fill the place.                                                  | Not implemented                                                        | **NOT RUN** |
| Concurrent final-place requests       | At most one request takes the last place; verify using process-level MySQL/InnoDB integration test with both transactions. | Not implemented; agent has no isolated MySQL concurrency test database | **BLOCKED** |
| Attendance without valid registration | No attendance can be created without a referenced registration.                                                            | Not implemented                                                        | **NOT RUN** |
| Duplicate check-in                    | Unique registration FK rejects a second attendance record.                                                                 | Not implemented                                                        | **NOT RUN** |
| Cancelled registration check-in       | Check-in is denied.                                                                                                        | Not implemented                                                        | **NOT RUN** |
| Member attempts check-in              | Forbidden.                                                                                                                 | Not implemented                                                        | **NOT RUN** |
| Owner/Admin same community            | Authorized to check in within their community.                                                                             | Not implemented                                                        | **NOT RUN** |
| Owner/Admin cross-community           | Forbidden even with a substituted event/registration identifier.                                                           | Not implemented                                                        | **NOT RUN** |
| Super Admin                           | Authorized across communities through the existing Gate.                                                                   | Not implemented                                                        | **NOT RUN** |
| Membership removed after registration | Confirm whether the existing attempt remains valid for check-in; proposal retains it unless cancelled.                     | Not implemented                                                        | **NOT RUN** |
| Delete event/registration history     | Restrictive foreign keys retain referenced history.                                                                        | Not implemented                                                        | **NOT RUN** |
| Migration rollback                    | Only the newly added tables are dropped in dependency order; existing events/users/communities remain.                     | No migration exists                                                    | **NOT RUN** |

Sequential SQLite feature tests can cover constraints and business rules but cannot demonstrate row-lock concurrency because SQLite does not provide the same `SELECT ... FOR UPDATE` behavior as MySQL. Run the concurrency test only against an isolated disposable MySQL test database. Do not use a shared database or destructive reset commands.

### Checks run for this request (2026-12-14)

These results verify the current application baseline; they do not verify unimplemented Phase 2.5.0 behavior.

| Check                                 | Status              | Actual result                                                                                                                                                              |
| ------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Event foundation and management tests | **PASS**            | `php artisan test --compact tests/Feature/EventFoundationTest.php tests/Feature/EventManagementTest.php`: 27 tests, 152 assertions.                                        |
| Full Laravel suite                    | **PASS**            | `php artisan test --compact`: 106 tests, 480 assertions.                                                                                                                   |
| Pint                                  | **PASS**            | `vendor/bin/pint --test`.                                                                                                                                                  |
| PHPStan                               | **PASS**            | `vendor/bin/phpstan analyse --debug --memory-limit=1G`: 0 errors.                                                                                                          |
| Frontend formatting/lint              | **PASS**            | `npm run check:fix` formatted the edited Markdown; final `npm run check` reported 88 formatted files and 79 linted files without warnings/errors.                          |
| TypeScript                            | **PASS**            | `npm run types:check`.                                                                                                                                                     |
| Production build                      | **PASS**            | `npm run build`; optional missing `fontaine` notice only.                                                                                                                  |
| Composer validation                   | **PASS**            | `composer validate --no-check-publish`.                                                                                                                                    |
| Phase 2.5.0-specific automated tests  | **NOT RUN**         | Registration and attendance code does not exist. Existing test passes are regression/baseline results only.                                                                |
| Existing MySQL migration status       | **PASS (reported)** | Developer output shows every migration through `create_events_table` as `Ran`; `php artisan migrate` reported `Nothing to migrate`. Agent-side connection remains blocked. |

### Existing Events browser smoke (2026-12-14)

Using the already-running local app in Safari as Demo Admin, `/events` loaded and showed the existing published `hehenak` row. The Create Event dialog opened and its fields rendered. Cancel and Escape issued through the computer-use accessibility controls did not dismiss the dialog; reloading `/events` restored the list. No event was submitted or changed. Because the automation click may not match a normal mouse action, dismissal is **BLOCKED/inconclusive**, not a confirmed product defect. Registration and attendance have no browser screens in this phase, so they cannot be browser-tested yet. Light mode, responsive viewports, and role-scoped browser access were not checked.

### Decisions to resolve before implementation

1. May Owner/Admin users register as participants, or only memberships whose role is `member`? Recommended default: any existing membership may participate; registration is a participant action, separate from admin permissions.
2. If registration end is unset, should registration close at event start/end, or stay open for a Published event? Proposed default: only explicit configured bounds close registration; no implicit cutoff.
3. Should check-in be restricted to the event time window? Proposed default: no time restriction until specified; require a registered attempt and authorized checker.
4. Confirm generated-column support on the target MySQL and SQLite versions. If unavailable, use a separate active-registration reservation table, which adds transaction complexity but preserves the same attempt history.
5. If community membership is removed after registration, should check-in remain allowed? Proposed default: yes, until an administrator cancels that registration.
6. Should check-in remain available after marking the event Completed? Proposed default: yes, to allow attendance reconciliation; deny for Draft/Cancelled events.

No Phase 2.5.0 behavior checks were possible because this task remains an audit/design approval gate. The checks above cover existing modules only. Approval of the design and listed policy decisions is required before adding migrations, models, services, or phase-specific tests.

## N. Security & lifecycle authorization audit fix checks (2026-12-17)

This change removes the global `Gate::before` Super Admin bypass from `AppServiceProvider`, scopes Super Admin community authority explicitly to `CommunityPolicy::before()`, separates role/community authorization (Policies) from domain-state validation (Models + Services), and handles invalid lifecycle transitions with controlled validation errors rather than uncaught `DomainException` HTTP 500s. No database schema changes were made.

### Automated scenarios verified (2026-12-17)

| Scenario                                                                                                   | Expected result                                                                                                                                                                                      | Actual result                                                | Status   |
| ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | -------- |
| Super Admin on Draft/Published/Cancelled/Completed events                                                  | UI `can_*` flags match lifecycle state; invalid transitions/edits/deletes redirect with controlled `status`/`poster`/`event` validation errors (never HTTP 500); terminal records & posters retained | Passed in `EventManagementTest`                              | **PASS** |
| Super Admin on Cancelled/Completed/past/recurring running schedules                                        | `can_delete` is `false`; `/edit` redirects to show with `status` error; invalid update/cancel/complete/delete return controlled validation errors; valid future one-time schedule deletion succeeds  | Passed in `ScheduleManagementTest`                           | **PASS** |
| Owner & Admin invalid lifecycle actions in own community                                                   | Authorized by role policy, rejected by domain-state service with controlled `status`/`event`/`schedule` validation errors; record unchanged                                                          | Passed in `EventManagementTest` and `ScheduleManagementTest` | **PASS** |
| Foreign-community Owner/Admin & same-community Member on events and schedules (including terminal records) | `403 Forbidden` on all view/edit/update/lifecycle/delete/poster routes (authorization enforced before state checks)                                                                                  | Passed in `EventManagementTest` and `ScheduleManagementTest` | **PASS** |
| Super Admin global community authority vs unrelated gates                                                  | Super Admin allowed on `access-dashboard` and all `CommunityPolicy` abilities; denied on unrelated non-community gate returning `false`                                                              | Passed in `RoleAuthorizationTest`                            | **PASS** |

### Automated command results (2026-12-17)

| Check                          | Command                                                                                                                                                                                                 | Status   | Actual result                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------ |
| Focused auth & lifecycle suite | `php artisan test --compact tests/Feature/Authorization/RoleAuthorizationTest.php tests/Feature/EventFoundationTest.php tests/Feature/EventManagementTest.php tests/Feature/ScheduleManagementTest.php` | **PASS** | 64 passed, 599 assertions (`1.18s`)                    |
| Full Laravel test suite        | `php artisan test --compact`                                                                                                                                                                            | **PASS** | 111 passed, 790 assertions (`2.68s`)                   |
| Pint                           | `vendor/bin/pint --test`                                                                                                                                                                                | **PASS** | 0 formatting issues                                    |
| PHPStan                        | `vendor/bin/phpstan analyse --debug --memory-limit=1G`                                                                                                                                                  | **PASS** | Level 7, 0 errors                                      |
| Frontend format & lint         | `npm run check`                                                                                                                                                                                         | **PASS** | 89 formatted files, 79 linted files, 0 warnings/errors |
| TypeScript                     | `npm run types:check`                                                                                                                                                                                   | **PASS** | 0 errors                                               |
| Production build               | `npm run build`                                                                                                                                                                                         | **PASS** | Built in `907ms` (optional `fontaine` warning only)    |

### Manual verification status

Developer reported on 2026-12-17 that manual browser QA for the security and lifecycle authorization fix was completed, without providing scenario-level pass/fail output or defect notes. Per verification standards (never fabricate test results), individual rows below remain **REPORTED COMPLETE — SCENARIO DETAILS PENDING** until exact passed/failed outcomes are supplied:

| Scenario                                                                                                      | Status              | Notes                                                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Super Admin events lifecycle & terminal-state enforcement (`/events`, `/events/{id}`, `/events/{id}/edit`) | **PENDING DETAILS** | Developer reported QA complete on 2026-12-17; specific pass/fail details not yet provided.                                                                     |
| B. Super Admin running schedules lifecycle & `schedules/show.tsx` error banner                                | **PENDING DETAILS** | Developer reported QA complete on 2026-12-17; specific pass/fail details not yet provided.                                                                     |
| C. Owner & Admin own-community lifecycle errors and cross-community `403` isolation                           | **PENDING DETAILS** | Developer reported QA complete on 2026-12-17; local MySQL currently shows only 1 community (`Awurawurun Demo Community`) and no Super Admin account persisted. |
| D. Member dashboard & admin route `403` denial                                                                | **PENDING DETAILS** | Developer reported QA complete on 2026-12-17; specific pass/fail details not yet provided.                                                                     |
| E. Light/dark theme and modal dismissal spot-check                                                            | **PENDING DETAILS** | Developer reported QA complete on 2026-12-17; specific pass/fail details not yet provided.                                                                     |

## O. Phase 2.2 Community & Member Management + Dashboard Overview checks (2026-12-17)

Phase 2.2 adds Administrator web Community CRUD, archive/restore, safe history-preserving deletion, and Community Member Management (add by email, role change, removal, search, role filter, pagination), plus live authorization-scoped overview boxes and a per-community breakdown table on `/dashboard`. There are no new mobile API endpoints in this milestone.

### Setup requirements before local browser QA

1. Local MySQL migration status: `2026_12_17_000000_add_management_columns_to_communities_table` has already been applied to `awurawurun` (`[6] Ran`; all 13 migrations `Ran`). Verify anytime with `php artisan migrate:status`. Never use `migrate:fresh` or `db:wipe`.

2. Start Laravel (`php artisan serve`) and Vite (`npm run dev`).
3. Ensure local test accounts exist: Demo Owner (`owner@awurawurun.test` / `OwnerPassword123!`), Demo Admin (`admin@awurawurun.test` / `AdminPassword123!`), plus a local Super Admin, an unassigned registered runner account for add-member tests, a Member account, and a second community with a foreign Owner/Admin created via Tinker.

### Automated test & quality results (2026-12-17)

| Check                                    | Command                                                                      | Status   | Actual result                                          |
| ---------------------------------------- | ---------------------------------------------------------------------------- | -------- | ------------------------------------------------------ |
| Phase 2.2 feature tests                  | `php artisan test --compact tests/Feature/CommunityManagementTest.php`       | **PASS** | 9 passed, 203 assertions (`495ms`)                     |
| Dashboard feature tests                  | `php artisan test --compact tests/Feature/DashboardTest.php`                 | **PASS** | 5 passed, 62 assertions (`314ms`)                      |
| Full Laravel test suite                  | `php artisan test --compact`                                                 | **PASS** | 121 passed, 1048 assertions (`3.09s`)                  |
| Pint                                     | `vendor/bin/pint --test`                                                     | **PASS** | 0 formatting issues                                    |
| PHPStan                                  | `vendor/bin/phpstan analyse --debug --memory-limit=1G`                       | **PASS** | Level 7, 0 errors                                      |
| Frontend format & lint                   | `npm run check`                                                              | **PASS** | 93 formatted files, 83 linted files, 0 warnings/errors |
| TypeScript                               | `npm run types:check`                                                        | **PASS** | 0 errors                                               |
| Production build                         | `npm run build`                                                              | **PASS** | Built in `903ms` (optional `fontaine` warning only)    |
| Community route registration             | `php artisan route:list --path=communities`                                  | **PASS** | 11 web routes + 4 existing schedule API reads          |
| Disposable SQLite migration up/down      | Temp SQLite `migrate` → `migrate:rollback --step=1` → `migrate`              | **PASS** | Clean up/down/up; temp file deleted                    |
| Disposable MySQL 9.6.0 migration up/down | Temp `awurawurun_phase22_verify` `migrate` → `rollback --step=1` → `migrate` | **PASS** | Clean up/down/up; temp DB dropped                      |
| Local MySQL (`awurawurun`) migration     | `php artisan migrate` & `php artisan migrate:status`                         | **PASS** | All 13 migrations `Ran` (`2026_12_17_000000` batch 6)  |

### Manual browser QA scenarios — Community CRUD & Member Management

| Scenario                                       | Steps                                                                                                                                                                                   | Expected result                                                                                                                                                                        | Status      |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Navigation & scoped listing                    | Sign in as Owner, Admin, and Super Admin; click **Communities** in sidebar/header                                                                                                       | Super Admin sees all communities; Owner/Admin see only communities where they hold Owner/Admin role; **Create community** button visible to Owner & Super Admin, hidden for Admin-only | **NOT RUN** |
| Create community                               | As Owner or Super Admin, click **Create community**, submit valid name + optional description                                                                                           | Dialog closes, success toast appears, community appears in list with `Active` badge and creator listed as `Owner`                                                                      | **NOT RUN** |
| Filter & search communities                    | Filter by community name and `Active` / `Archived` status, then click **Reset**                                                                                                         | List narrows accurately; empty filter shows clear empty state; Reset restores full list                                                                                                | **NOT RUN** |
| Edit community                                 | As Owner or Super Admin, open `/communities/{id}`, click **Edit**, update name/description, save                                                                                        | Redirects to `/communities/{id}` with success toast and updated values; Admin does not see Edit and gets `403` on `/communities/{id}/edit`                                             | **NOT RUN** |
| Archive & restore community                    | As Owner or Super Admin, click **Archive community**; verify Edit/Add member/Role controls lock and `/communities/{id}/edit` redirects with `status` error; click **Restore community** | Status toggles to `Archived` (preserving all schedules/events/members) and restores cleanly to `Active`; Admin gets `403`                                                              | **NOT RUN** |
| Safe deletion vs history protection            | Create an empty community and click **Delete community**; inspect a community with schedules/events                                                                                     | Empty community deletes cleanly with toast; community with schedules/events hides Delete button and direct `DELETE` returns controlled error preserving records                        | **NOT RUN** |
| Add existing member, unknown email & duplicate | As Owner/Admin on active community, open **Add member**, submit unknown email, then existing user email, then same email again                                                          | Unknown email shows inline validation error; valid email adds member with toast; duplicate email shows inline error                                                                    | **NOT RUN** |
| Role changes & Admin Owner-restriction         | As Admin, verify role dropdown only offers `Admin`/`Member` and Owner rows are protected; change Member ↔ Admin; as Owner/Super Admin, promote a user to `Owner`                        | Admin can manage Admin/Member only; Owner/Super Admin can promote/demote/remove secondary Owners                                                                                       | **NOT RUN** |
| Last Owner protection                          | On a community with a single Owner, inspect Owner row and attempt demotion/removal (even as Super Admin)                                                                                | Owner row displays `Last owner` / `Protected`; backend rejects any direct demotion or removal with controlled `member` error                                                           | **NOT RUN** |
| Member search, filter & pagination             | Search member by name/email, filter by role (`Owner`/`Admin`/`Member`), paginate when >15 members                                                                                       | Member table updates accurately and preserves query params across pages                                                                                                                | **NOT RUN** |
| Cross-community & Member denial                | As foreign Owner/Admin, open another community's `/communities/{id}` or `/edit`; as Member, open `/communities`                                                                         | All unauthorized requests return `403 Forbidden`                                                                                                                                       | **NOT RUN** |
| Responsive layout & light/dark themes          | Toggle Light and Dark modes and narrow viewport to mobile width on `/communities`, `/communities/{id}`, and `/communities/{id}/edit`                                                    | Readable contrast, usable tables/forms/dialogs, Escape closes idle modals, no horizontal page overflow                                                                                 | **NOT RUN** |
| Dashboard overview boxes & community breakdown | Open `/dashboard` as Owner, Admin, and Super Admin; verify Communities, Running Schedules, Recurring Schedules, and Events totals + breakdown links                                     | Totals match actual scoped DB counts (Super Admin sees all communities; Owner/Admin see only assigned communities); clicking each box link navigates to its matching module            | **NOT RUN** |

## P. Mobile API Foundation & Community Discovery checks (2026-12-17)

Adds `GET /api/v1/communities` and `GET /api/v1/communities/{community}`, enriches `/api/v1/me` membership context (`community_id`, `community_name`, `joined_at`, excluding archived communities), enforces archived-community `404` hiding consistently across all `/api/v1/communities/{community}*` endpoints (after `CommunityPolicy::viewMobile` `403` authorization), and publishes `docs/mobile-api-contract.md` plus the executable Insomnia guide in Section G. No database migrations were added.

### Automated verification results (2026-12-17)

| Check                    | Command                                                                                                              | Status      | Actual result                                                              |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------- |
| Registered API routes    | `php artisan route:list --path=api`                                                                                  | **PASS**    | 9 routes under `/api/v1` (3 auth, 2 community discovery, 4 schedule reads) |
| Focused Mobile API suite | `php artisan test --compact tests/Feature/Api/V1/AuthApiTest.php tests/Feature/Api/V1/CommunityDiscoveryApiTest.php` | **PASS**    | 15 passed, 219 assertions (`420ms`)                                        |
| Full Laravel test suite  | `php artisan test --compact`                                                                                         | **PASS**    | 128 passed, 1219 assertions (`3.23s`)                                      |
| Pint                     | `vendor/bin/pint --test`                                                                                             | **PASS**    | 0 formatting issues                                                        |
| PHPStan                  | `vendor/bin/phpstan analyse --debug --memory-limit=1G`                                                               | **PASS**    | Level 7, 0 errors                                                          |
| Frontend format & lint   | `npm run check`                                                                                                      | **PASS**    | Verified after doc formatting (see final run)                              |
| TypeScript               | `npm run types:check`                                                                                                | **PASS**    | 0 errors                                                                   |
| Production build         | `npm run build`                                                                                                      | **PASS**    | Built cleanly (optional `fontaine` warning only)                           |
| Manual Insomnia QA       | Section G checklist                                                                                                  | **NOT RUN** | Awaiting developer execution in Insomnia                                   |
