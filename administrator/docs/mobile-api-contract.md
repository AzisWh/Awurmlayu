# Awurawurun — Mobile REST API Contract (`/api/v1`)

**Last updated:** 2026-12-17  
**Application:** `administrator/` (Laravel 13 modular monolith)  
**Target Client:** React Native + TypeScript  
**API Version:** `v1`  
**Local Base URL:** `http://localhost:8000/api/v1` (or `http://127.0.0.1:8000/api/v1`)  
**Authentication:** Laravel Sanctum personal access tokens (`Authorization: Bearer <token>`)

This document reflects **only the endpoints actually implemented** in `routes/api.php` (9 registered routes). Planned future endpoints are listed separately under [Deferred Endpoints](#9-deferred--not-yet-implemented-endpoints).

---

## 1. Common Headers, Envelopes & Error Format

### Required Headers

- All requests: `Accept: application/json`
- Requests with JSON body (`POST /auth/login`): `Content-Type: application/json`
- Authenticated requests: `Authorization: Bearer <plainTextToken>`

### Success Response Formats

1. **Auth endpoints (`/auth/login`, `/me`, `/auth/logout`):**

```json
{
    "success": true,
    "message": "Profile retrieved",
    "data": {}
}
```

2. **Single-resource endpoints (`GET /communities/{community}`, `GET .../schedules/{schedule}`, `GET .../recurring-schedules/{recurringSchedule}`):**

```json
{
    "data": {},
    "success": true,
    "message": "Community retrieved."
}
```

3. **Paginated collection endpoints (`GET /communities`, `GET .../schedules`, `GET .../recurring-schedules`):**

```json
{
    "data": [],
    "links": {
        "first": "http://localhost:8000/api/v1/communities?page=1",
        "last": "http://localhost:8000/api/v1/communities?page=1",
        "prev": null,
        "next": null
    },
    "meta": {
        "current_page": 1,
        "from": 1,
        "last_page": 1,
        "links": [],
        "path": "http://localhost:8000/api/v1/communities",
        "per_page": 15,
        "to": 1,
        "total": 1
    },
    "success": true,
    "message": "Communities retrieved."
}
```

### Error Response Envelope

Configured globally for `/api/*` in `bootstrap/app.php`:

| Status | Meaning                                                                                                                                             | Example Body                                                                       |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `401`  | Missing, invalid, or revoked bearer token; invalid login credentials                                                                                | `{"success": false, "message": "Unauthenticated", "errors": null}`                 |
| `403`  | Authenticated user lacks membership/authorization for the target community                                                                          | `{"success": false, "message": "Forbidden", "errors": null}`                       |
| `404`  | Resource missing, archived community hidden from mobile API, inactive template hidden from Member, or schedule ID does not belong to path community | `{"success": false, "message": "Not found", "errors": null}`                       |
| `405`  | HTTP method not supported (for example `POST` on read-only endpoints)                                                                               | `{"success": false, "message": "Method not allowed", "errors": null}`              |
| `422`  | Query parameter or request body validation failure                                                                                                  | `{"success": false, "message": "Validation failed", "errors": {"field": ["..."]}}` |
| `429`  | Rate limit exceeded (`POST /auth/login`: 5 attempts/minute per email + IP)                                                                          | `{"success": false, "message": "Too Many Attempts.", "errors": null}`              |

Stack traces and internal exception details are never part of the API contract.

---

## 2. Authorization Matrix & Archived-Community Policy

Mobile API routes use `auth:sanctum` and `CommunityPolicy::viewMobile` (not the web dashboard's `can:access-dashboard` gate). Community membership is the primary data boundary.

| Endpoint                                                                      | Super Admin                                      | Owner (own)                                      | Admin (own)                                      | Member (own)                                        | Foreign / Unassigned            |
| ----------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------ | ------------------------------------------------ | --------------------------------------------------- | ------------------------------- |
| `POST /api/v1/auth/login`                                                     | Public                                           | Public                                           | Public                                           | Public                                              | Public                          |
| `GET /api/v1/me`                                                              | Own profile                                      | Own profile                                      | Own profile                                      | Own profile                                         | Own profile (empty memberships) |
| `POST /api/v1/auth/logout`                                                    | Current token                                    | Current token                                    | Current token                                    | Current token                                       | Current token                   |
| `GET /api/v1/communities`                                                     | All active communities                           | Own active communities                           | Own active communities                           | Own active communities                              | `200` with empty `data: []`     |
| `GET /api/v1/communities/{community}`                                         | Any active (`404` if archived)                   | Own active (`404` if archived)                   | Own active (`404` if archived)                   | Own active (`404` if archived)                      | `403`                           |
| `GET /api/v1/communities/{community}/schedules`                               | Any active (`404` if archived)                   | Own active (`404` if archived)                   | Own active (`404` if archived)                   | Own active (`404` if archived)                      | `403`                           |
| `GET /api/v1/communities/{community}/schedules/{schedule}`                    | Any active (`404` if mismatched/archived)        | Own active (`404` if mismatched/archived)        | Own active (`404` if mismatched/archived)        | Own active (`404` if mismatched/archived)           | `403`                           |
| `GET /api/v1/communities/{community}/recurring-schedules`                     | Active & inactive (`404` if archived)            | Active & inactive (`404` if archived)            | Active & inactive (`404` if archived)            | Active only (`404` if archived)                     | `403`                           |
| `GET /api/v1/communities/{community}/recurring-schedules/{recurringSchedule}` | Active & inactive (`404` if mismatched/archived) | Active & inactive (`404` if mismatched/archived) | Active & inactive (`404` if mismatched/archived) | Active only (`404` if inactive/mismatched/archived) | `403`                           |

### Archived-Community Rules

- **Authorization runs before archive checks:** A non-member requesting `/api/v1/communities/{archived}` (or its schedules) receives `403 Forbidden`, preventing archive-state leakage.
- **Hidden from mobile API:** Archived communities are excluded from `GET /api/v1/me` (`community_memberships`) and `GET /api/v1/communities`, and return `404 Not found` on `GET /api/v1/communities/{community}`, `/schedules`, and `/recurring-schedules` for all authorized actors (including Super Admin).

---

## 3. Authentication Endpoints

### 3.1 `POST /api/v1/auth/login`

- **Auth:** Public (throttled: `5` requests/minute per lowercased `email` + IP via `throttle:api-login`).
- **Email verification:** Not required for mobile token issuance (review before production launch).
- **Body parameters:**
    - `email` (`string`, required, valid email, max 255; trimmed & lowercased)
    - `password` (`string`, required)
    - `device_name` (`string`, required, max 255)
- **Token behavior:** Issues a Sanctum personal access token with ability `["mobile"]`. Only the SHA-256 hash is persisted in `personal_access_tokens`; the plaintext token is returned once.

**Success (`200 OK`):**

```json
{
    "success": true,
    "message": "Login successful",
    "data": {
        "user": {
            "id": 3,
            "name": "Demo Owner",
            "email": "owner@awurawurun.test",
            "is_super_admin": false,
            "global_role": null,
            "community_memberships": [
                {
                    "id": 1,
                    "community_id": 1,
                    "community_name": "Awurawurun Demo Community",
                    "role": "owner",
                    "joined_at": "2026-12-12T12:24:30+00:00",
                    "community": {
                        "id": 1,
                        "name": "Awurawurun Demo Community"
                    }
                }
            ]
        },
        "token": "1|plainTextSanctumTokenReturnedOnce"
    }
}
```

**Errors:** `401` (`Invalid credentials`), `422` (`Validation failed`), `429` (`Too Many Attempts.`).

### 3.2 `GET /api/v1/me`

- **Auth:** Required (`auth:sanctum`).
- **Behavior:** Returns the authenticated user's safe profile and active community membership context (`community_id`, `community_name`, `role`, `joined_at`, plus `community: { id, name }`). Never exposes `password`, `two_factor_secret`, `two_factor_recovery_codes`, `remember_token`, or access tokens.

**Success (`200 OK`):**

```json
{
    "success": true,
    "message": "Profile retrieved",
    "data": {
        "user": {
            "id": 3,
            "name": "Demo Owner",
            "email": "owner@awurawurun.test",
            "is_super_admin": false,
            "global_role": null,
            "community_memberships": [
                {
                    "id": 1,
                    "community_id": 1,
                    "community_name": "Awurawurun Demo Community",
                    "role": "owner",
                    "joined_at": "2026-12-12T12:24:30+00:00",
                    "community": {
                        "id": 1,
                        "name": "Awurawurun Demo Community"
                    }
                }
            ]
        }
    }
}
```

**Errors:** `401`.

### 3.3 `POST /api/v1/auth/logout`

- **Auth:** Required (`auth:sanctum`).
- **Behavior:** Revokes **only the current access token** used in the `Authorization` header. Other devices' tokens for the same user remain valid.

**Success (`200 OK`):**

```json
{
    "success": true,
    "message": "Logout successful",
    "data": null
}
```

**Errors:** `401`.

---

## 4. Community Discovery Endpoints

### 4.1 `GET /api/v1/communities`

- **Auth:** Required (`auth:sanctum`).
- **Behavior:** Lists active communities associated with the authenticated user's memberships (or all active communities for Super Admin), ordered alphabetically by `name`, paginated. Excludes archived communities.
- **Query parameters:**
    - `search` (`string`, optional, max 100) — partial match on community `name`.
    - `page` (`integer`, optional, min `1`) — page number.
    - `per_page` (`integer`, optional, min `1`, max `50`, default `15`) — items per page.

**Success (`200 OK`):**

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
        "from": 1,
        "last_page": 1,
        "links": [],
        "path": "http://localhost:8000/api/v1/communities",
        "per_page": 15,
        "to": 1,
        "total": 1
    },
    "success": true,
    "message": "Communities retrieved."
}
```

_(Note: For a Super Admin who does not hold a direct membership row in a community, `membership` is `null`.)_

**Errors:** `401`, `405` (non-GET), `422` (invalid `search`, `page`, or `per_page`).

### 4.2 `GET /api/v1/communities/{community}`

- **Auth:** Required (`auth:sanctum`) + `CommunityPolicy::viewMobile`.
- **Behavior:** Returns details for an active community the user belongs to (or any active community for Super Admin).

**Success (`200 OK`):**

```json
{
    "data": {
        "id": 1,
        "name": "Awurawurun Demo Community",
        "description": null,
        "members_count": 3,
        "membership": {
            "role": "member",
            "joined_at": "2026-12-12T12:24:31+00:00"
        },
        "created_at": "2026-12-12T12:24:30+00:00",
        "updated_at": "2026-12-12T12:24:30+00:00"
    },
    "success": true,
    "message": "Community retrieved."
}
```

**Errors:** `401`, `403` (not a member of that community), `404` (community does not exist or is archived), `405`.

---

## 5. Running Schedule Endpoints

### 5.1 `GET /api/v1/communities/{community}/schedules`

- **Auth:** Required (`auth:sanctum`) + `CommunityPolicy::viewMobile`.
- **Pagination:** Fixed `20` items per page, ordered ascending by `starts_at`.
- **Query parameters:**
    - `from` (`YYYY-MM-DD`, optional) — filters `schedule_date >= from`.
    - `to` (`YYYY-MM-DD`, optional, must be `>= from` when `from` is supplied) — filters `schedule_date <= to`.
    - `status` (`scheduled` | `cancelled` | `completed`, optional).
    - `period` (`upcoming` | `past` | `all`, optional) — compares `starts_at` against current UTC time.
    - `search` (`string`, optional, max 100) — partial match on `title`.
    - `page` (`integer`, optional, min `1`).

**Success (`200 OK`):**

```json
{
    "data": [
        {
            "id": 1,
            "community_id": 1,
            "recurring_schedule_id": null,
            "title": "Saturday easy run",
            "description": "Easy pace.",
            "schedule_date": "2026-12-20",
            "starts_at": "2026-12-19T23:00:00+00:00",
            "timezone": "Asia/Jakarta",
            "duration_minutes": 60,
            "location": "Town park",
            "latitude": "-6.2000000",
            "longitude": "106.8000000",
            "distance_km": "5.00",
            "difficulty": "beginner",
            "status": "scheduled"
        }
    ],
    "links": {},
    "meta": {
        "current_page": 1,
        "per_page": 20,
        "total": 1
    },
    "success": true,
    "message": "Schedules retrieved."
}
```

**Errors:** `401`, `403`, `404` (community missing or archived), `405`, `422`.

### 5.2 `GET /api/v1/communities/{community}/schedules/{schedule}`

- **Auth:** Required (`auth:sanctum`) + `CommunityPolicy::viewMobile`.
- **Behavior:** Returns one running schedule belonging to `{community}`. Substituting a `{schedule}` ID from another community returns `404`.

**Success (`200 OK`):** `{ "data": { ...RunningScheduleResource }, "success": true, "message": "Schedule retrieved." }`

**Errors:** `401`, `403`, `404`, `405`.

---

## 6. Recurring Schedule Endpoints

### 6.1 `GET /api/v1/communities/{community}/recurring-schedules`

- **Auth:** Required (`auth:sanctum`) + `CommunityPolicy::viewMobile`.
- **Pagination:** Fixed `20` items per page, ordered alphabetically by `title`.
- **Role visibility:** Members see **active templates only** (`is_active = true`). Owners, Admins, and Super Admins may see both active and inactive templates and filter by `active`.
- **Query parameters:**
    - `active` (`0` | `1`, optional; ignored for `member` role, which always returns active templates only).
    - `search` (`string`, optional, max 100) — partial match on `title`.
    - `page` (`integer`, optional, min `1`).

**Success (`200 OK`):**

```json
{
    "data": [
        {
            "id": 1,
            "community_id": 1,
            "title": "Weekly Saturday Run",
            "description": null,
            "start_time": "06:00",
            "duration_minutes": 60,
            "location": "Town park",
            "latitude": null,
            "longitude": null,
            "distance_km": "5.00",
            "difficulty": "beginner",
            "frequency": "weekly",
            "weekdays": [6],
            "day_of_month": null,
            "starts_on": "2026-12-12",
            "ends_on": null,
            "timezone": "Asia/Jakarta",
            "is_active": true
        }
    ],
    "links": {},
    "meta": {
        "current_page": 1,
        "per_page": 20,
        "total": 1
    },
    "success": true,
    "message": "Recurring schedules retrieved."
}
```

**Errors:** `401`, `403`, `404` (community missing or archived), `405`, `422`.

### 6.2 `GET /api/v1/communities/{community}/recurring-schedules/{recurringSchedule}`

- **Auth:** Required (`auth:sanctum`) + `CommunityPolicy::viewMobile`.
- **Behavior:** Returns one recurring template belonging to `{community}`. Returns `404` if mismatched to another community, if the community is archived, or if a Member requests an inactive template.

**Success (`200 OK`):** `{ "data": { ...RecurringScheduleResource }, "success": true, "message": "Recurring schedule retrieved." }`

**Errors:** `401`, `403`, `404`, `405`.

---

## 7. Pagination & Performance Notes

- `GET /api/v1/communities` supports configurable `per_page` (`1`–`50`, default `15`) and eager-loads `memberships_count` plus the authenticated user's membership row to avoid N+1 queries.
- Schedule and recurring schedule collections paginate at a fixed `20` items per page (`page` query parameter supported; `per_page` is not implemented on schedule endpoints).
- `starts_at` is serialized as a UTC ISO-8601 string alongside `timezone` (IANA identifier) so React Native clients can format local times accurately.

---

## 8. Known Limitations

- Mobile login does not require verified email (`email_verified_at` may be null); review this policy before public launch.
- Schedule and recurring schedule API routes are strictly read-only (`POST`/`PUT`/`PATCH`/`DELETE` return `405`).
- `RecurringScheduleIndexRequest` validates optional `frequency`, but `CommunityRecurringScheduleController::index()` currently filters by `active` and `search` only (not `frequency`).
- No mobile Event read endpoints exist yet (Events are Administrator web-only in Phase 2.4.1).

---

## 9. Deferred / Not Yet Implemented Endpoints

The following belong to future approved milestones and are **not** available in `/api/v1`:

- Mobile event listing/detail endpoints and public/mobile poster access.
- Event registration, cancellation, and registration status (Phase 2.5.1).
- Attendance and check-in APIs (Phase 2.5.3).
- Strava OAuth and activity import/claiming (Phase 3).
- GPS tracking, routes, leaderboards, achievements, push notifications, and payments (Phase 4+).
