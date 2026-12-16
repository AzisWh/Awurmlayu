# PRODUCT REQUIREMENTS DOCUMENT (PRD)
# Awurawurun — Phase 1: Community Management & Core Backend

**Project:** Awurawurun  
**Document Version:** 3.0.0  
**Status:** Ready for Implementation  
**Development Strategy:** Backend First  
**Backend:** Laravel (PHP)  
**Database:** MySQL  
**Admin Dashboard:** Inertia.js + React + TypeScript  
**Styling:** Tailwind CSS  
**Future Mobile Application:** React Native + TypeScript  
**Project Directory:** `awurun/administrator`

---

# 1. Project Overview

## 1.1 Background

Awurawurun is a running community platform designed to centralize community management, running schedules, event organization, and member participation.

Running communities commonly coordinate their activities through messaging groups and social media. This creates several operational challenges:

- Running schedules and event information are scattered across multiple communication channels.
- Member information is difficult to manage centrally.
- Event registration and attendance are handled manually.
- Community administrators have limited visibility into member participation.
- Historical event information and participation records are difficult to track.

Awurawurun aims to solve these problems through a centralized digital platform consisting of an administrative dashboard and a backend system that will eventually support a dedicated mobile application.

## 1.2 Product Vision

Build a centralized platform that allows Awurawurun administrators to manage their running community while providing a foundation for members to discover events, participate in activities, and track their community engagement.

The long-term vision is to evolve Awurawurun into a community-oriented running platform with:

- Personal running activity tracking.
- Strava integration.
- Native GPS tracking.
- Community running statistics.
- Pelari Kalcer leaderboard.
- Achievements and running challenges.
- Event registration and payment integration.

## 1.3 Phase 1 Objectives

Phase 1 focuses on establishing the core backend infrastructure and administrative dashboard.

Primary objectives:

1. Build a functional community management system.
2. Establish a reliable relational database.
3. Implement authentication and authorization.
4. Implement community and membership management.
5. Implement recurring running schedules.
6. Implement event management and registration.
7. Implement attendance management.
8. Provide REST API endpoints for future React Native integration.

---

# 2. Project Initialization

## 2.1 Project Structure

The agent is responsible for initializing the Laravel project.

The project must be created inside the existing or newly created `awurun` root directory.

Required directory structure:

```text
awurun/
│
└── administrator/
    ├── app/
    ├── bootstrap/
    ├── config/
    ├── database/
    ├── public/
    ├── resources/
    │   ├── js/
    │   ├── css/
    │   └── views/
    ├── routes/
    ├── storage/
    ├── tests/
    ├── vendor/
    ├── artisan
    ├── composer.json
    ├── package.json
    └── ...
```

The `administrator` directory must contain the complete Laravel application.

Do not place Laravel files directly inside the `awurun` root directory.

Do not create unnecessary nested project directories such as:

```text
awurun/
└── administrator/
    └── administrator/
```

## 2.2 Initialization Instructions

The agent must:

1. Inspect the current working directory.
2. Inspect whether `awurun` already exists.
3. Inspect whether `awurun/administrator` already exists.
4. Preserve any existing files.
5. Initialize a new Laravel application inside `awurun/administrator`.
6. Install the required dependencies.
7. Configure MySQL.
8. Install and configure Inertia.js with React and TypeScript.
9. Configure Tailwind CSS.
10. Verify the application can run successfully.

Use the official Laravel installation workflow.

The agent must select a Laravel version compatible with the installed PHP environment and available dependencies.

Do not overwrite an existing Laravel application.

If the target directory already contains a project, inspect it before making changes.

## 2.3 Required Technology Stack

| Layer | Technology |
|---|---|
| Backend | Laravel |
| Language | PHP |
| Database | MySQL |
| Frontend Bridge | Inertia.js |
| Frontend | React |
| Frontend Language | TypeScript |
| Styling | Tailwind CSS |
| Authentication | Laravel-supported session authentication |
| API Authentication | Laravel Sanctum |
| API Format | RESTful JSON |
| API Versioning | `/api/v1` |
| Testing | PHPUnit or Pest |
| Dependency Management | Composer + NPM |

Use stable, compatible package versions. Do not install unnecessary dependencies.

---

# 3. Product Scope

## 3.1 In Scope

| Module | Description | Priority |
|---|---|---|
| Authentication | Login, logout, session management | Must Have |
| Authorization | Global roles and community permissions | Must Have |
| User Management | Create, view, update, manage users | Must Have |
| Community Management | Manage community information | Must Have |
| Membership Management | Manage community members and roles | Must Have |
| Running Schedule | Manage recurring running schedules | Must Have |
| Event Management | Create and manage community events | Must Have |
| Event Registration | Register members for events | Must Have |
| Attendance | Record and verify event attendance | Must Have |
| Admin Dashboard | Display community operational statistics | Must Have |
| REST API | Provide versioned APIs for future mobile clients | Must Have |

## 3.2 Out of Scope

Do not implement the following in Phase 1:

1. Strava OAuth integration.
2. Strava activity synchronization.
3. Native GPS tracking.
4. Live location sharing.
5. Activity history and running statistics.
6. Personal Run and Community Run classification.
7. Pelari Kalcer leaderboard.
8. Achievements and running challenges.
9. Payment gateway integration.
10. Push notifications.
11. Rust services.
12. Real-time tracking and WebSocket infrastructure.

These features belong to subsequent development phases.

---

# 4. Technical Architecture

## 4.1 Architecture Style

Use a modular monolithic architecture.

Laravel will act as the primary backend application responsible for:

- Authentication and authorization.
- Business logic.
- Database operations.
- Validation.
- REST API.
- Admin dashboard rendering.
- Event registration.
- Attendance management.

Inertia.js will connect Laravel with the React administrative dashboard.

React Native will consume the versioned REST API in a future phase.

## 4.2 High-Level Architecture

```text
                 AWURAWURUN PLATFORM

                 ADMIN DASHBOARD
                 React + Inertia
                        |
                        v
                 LARAVEL BACKEND
                 ----------------
                 Authentication
                 Authorization
                 User Management
                 Community Management
                 Membership Management
                 Schedule Management
                 Event Management
                 Registration
                 Attendance
                 REST API
                        |
                        v
                      MYSQL

                 FUTURE CLIENTS
                 ----------------
                 React Native Mobile
                 Strava Integration
                 Native GPS Tracking
                 Payment Gateway
```

## 4.3 Architectural Principles

1. Use modular monolithic architecture instead of microservices.
2. Follow Laravel conventions.
3. Keep business logic outside controllers when appropriate.
4. Use Form Requests for request validation.
5. Use Policies and Gates for authorization.
6. Use Eloquent relationships consistently.
7. Use database transactions for critical operations.
8. Use API Resources for consistent JSON responses.
9. Use database migrations as the source of truth.
10. Avoid unnecessary abstractions and overengineering.

## 4.4 Suggested Laravel Structure

```text
administrator/
├── app/
│   ├── Enums/
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── Admin/
│   │   │   └── Api/V1/
│   │   ├── Requests/
│   │   └── Resources/
│   ├── Models/
│   ├── Policies/
│   ├── Services/
│   └── Actions/
│
├── database/
│   ├── factories/
│   ├── migrations/
│   └── seeders/
│
├── resources/
│   ├── js/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── hooks/
│   │   └── types/
│   └── css/
│
├── routes/
│   ├── web.php
│   └── api.php
│
├── tests/
│   ├── Feature/
│   └── Unit/
│
└── docs/
```

This is a recommended structure. The agent may adapt it to the installed Laravel starter kit and existing conventions.

---

# 5. User Roles & Authorization

## 5.1 Global Roles

### Super Admin

Responsible for managing the entire platform.

Permissions:

- Access global dashboard.
- Manage users.
- Create and manage communities.
- Manage global application settings.
- View community information.
- Assign or revoke global administrative roles.

### Community Owner

Responsible for managing a specific community.

Permissions:

- Manage community information.
- Manage community administrators.
- Manage members.
- Create and manage running schedules.
- Create and manage events.
- Manage event registrations.
- Verify event attendance.

### Community Admin

Responsible for daily community operations.

Permissions:

- View community dashboard.
- Manage members.
- Manage running schedules.
- Create and manage events.
- View event registrations.
- Record attendance.

### Community Member

A registered user who belongs to a community.

Permissions:

- View community information.
- View running schedules.
- View available events.
- Register for events.
- View their own registration status.
- View their own attendance history.

## 5.2 Authorization Rules

- A user can belong to multiple communities.
- A user can have different roles in different communities.
- Community administrators must not access unrelated community resources.
- Super Admin has platform-wide administrative access.
- Community Owner and Community Admin permissions must be scoped to their communities.
- Community Member cannot access administrative endpoints.
- Users must not manipulate another user's registration or attendance records.

Authorization must be enforced on the backend, not merely by hiding frontend buttons.

---

# 6. Functional Requirements

## 6.1 Authentication Module

Provide secure authentication for administrators and members.

Requirements:

- AUTH-001: Users can log in using email and password.
- AUTH-002: Users can log out securely.
- AUTH-003: Passwords must be securely hashed.
- AUTH-004: Invalid credentials must be rejected.
- AUTH-005: Unauthenticated users cannot access protected resources.
- AUTH-006: The backend must support authenticated API requests.
- AUTH-007: API authentication must use Laravel Sanctum.
- AUTH-008: Administrative web authentication must use secure Laravel sessions.

Expected Output:

- Login page.
- Logout functionality.
- Protected administrative routes.
- Authenticated API endpoints.
- Appropriate authentication error responses.

## 6.2 User Management

Requirements:

- USER-001: Administrators can view users.
- USER-002: Administrators can create users.
- USER-003: Administrators can update user information.
- USER-004: Administrators can view user details.
- USER-005: Administrators can activate or deactivate users.
- USER-006: Authorized administrators can assign global roles.
- USER-007: Duplicate email addresses must be prevented.
- USER-008: Historical user relationships must be preserved.

User attributes:

- Full name.
- Email.
- Password.
- Phone number.
- Avatar.
- Account status.
- Email verification status.
- Created date.
- Updated date.

Expected Output:

- User listing.
- Search and pagination.
- User creation.
- User editing.
- User detail.
- Account activation/deactivation.

## 6.3 Community Management

Requirements:

- COMM-001: Super Admin can create communities.
- COMM-002: Super Admin can view all communities.
- COMM-003: Authorized administrators can update community information.
- COMM-004: Administrators can manage community status.
- COMM-005: Every community must have a unique slug.
- COMM-006: Every community must have at least one designated owner.
- COMM-007: A community can have multiple administrators.

Community attributes:

- Name.
- Slug.
- Description.
- Logo.
- City.
- Status.
- Created by.
- Created date.
- Updated date.

Expected Output:

- Community listing.
- Community creation form.
- Community editing form.
- Community detail.
- Community member overview.

## 6.4 Membership Management

Requirements:

- MEM-001: Administrators can add existing users to a community.
- MEM-002: Administrators can view community members.
- MEM-003: Administrators can update membership roles.
- MEM-004: Administrators can activate or suspend memberships.
- MEM-005: Administrators can remove members.
- MEM-006: Duplicate memberships must be prevented.
- MEM-007: Membership permissions must be scoped to their community.

Membership roles:

- Owner.
- Admin.
- Member.

Membership status:

- Active.
- Pending.
- Suspended.
- Left.

Expected Output:

- Member listing.
- Add member functionality.
- Membership role management.
- Membership status management.
- Member details.

## 6.5 Running Schedule Management

Running schedules represent recurring templates rather than actual event occurrences.

Examples:

- Saturday Morning Run.
- Sunday Easy Run.
- Wednesday Night Run.

Requirements:

- SCH-001: Administrators can create schedules.
- SCH-002: Administrators can update schedules.
- SCH-003: Administrators can activate or deactivate schedules.
- SCH-004: Administrators can define recurring weekdays.
- SCH-005: Administrators can define starting times.
- SCH-006: Administrators can specify meeting locations.
- SCH-007: Administrators can define geographic coordinates.
- SCH-008: Administrators can associate events with schedules.

Schedule attributes:

- Community.
- Title.
- Description.
- Day of week.
- Start time.
- Location name.
- Location address.
- Latitude.
- Longitude.
- Active status.

Business Rule:

A running schedule does not automatically create an event. Administrators must create concrete event records.

Automatic event generation is not required in Phase 1.

Expected Output:

- Schedule listing.
- Create and update forms.
- Schedule details.
- Weekly schedule overview.
- Active/inactive management.

## 6.6 Event Management

Events represent actual activities with specific dates and times.

Event categories:

- Weekly Run.
- Monthly Event.
- Special Event.

Requirements:

- EVT-001: Administrators can create events.
- EVT-002: Administrators can update events.
- EVT-003: Administrators can publish events.
- EVT-004: Administrators can cancel events.
- EVT-005: Administrators can associate events with running schedules.
- EVT-006: Administrators can specify locations.
- EVT-007: Administrators can specify start and end times.
- EVT-008: Administrators can configure registration opening and closing times.
- EVT-009: Administrators can define maximum participant capacity.
- EVT-010: Administrators can view registrations.
- EVT-011: Registration after the deadline must be rejected.
- EVT-012: Registration when capacity is reached must be rejected.
- EVT-013: Cancelled events cannot accept registrations.

Event attributes:

- Community ID.
- Running schedule ID (nullable).
- Created by.
- Title.
- Description.
- Event type.
- Location name.
- Location address.
- Latitude.
- Longitude.
- Start datetime.
- End datetime.
- Registration opening datetime.
- Registration closing datetime.
- Capacity.
- Status.

Event status:

- Draft.
- Published.
- Cancelled.
- Completed.

Business Rules:

1. Draft events are not visible to ordinary members.
2. Published events can accept registrations when registration is open.
3. Cancelled events cannot accept registrations.
4. Completed events preserve historical registrations and attendance.
5. Capacity must be respected during concurrent requests.
6. Events must belong to valid communities.
7. Event creators must have sufficient permissions.

Expected Output:

- Event listing.
- Event creation.
- Event editing.
- Event detail.
- Publication management.
- Cancellation functionality.
- Registration overview.

## 6.7 Event Registration

Requirements:

- REG-001: Members can view available events.
- REG-002: Members can register for published events.
- REG-003: Members can view their registrations.
- REG-004: Members can cancel registrations when permitted.
- REG-005: The system generates unique registration codes.
- REG-006: Duplicate registrations must be prevented.
- REG-007: Event capacity must be validated.
- REG-008: Registration opening and closing times must be validated.
- REG-009: Administrators can view event registrations.
- REG-010: Administrators can manage registration status.

Registration status:

- Registered.
- Cancelled.
- Waitlisted (optional).

Waitlisting is not required in the initial implementation.

Expected Output:

- Registration management page.
- Member registration workflow.
- Registration details.
- Registration status management.
- Registration code generation.

## 6.8 Event Attendance

Registration and attendance must be treated as separate concepts.

A registered participant is not automatically considered present.

Requirements:

- ATT-001: Administrators can view registered participants.
- ATT-002: Administrators can check in participants.
- ATT-003: Administrators can manually mark attendance.
- ATT-004: Administrators can update attendance when authorized.
- ATT-005: The system records the administrator performing check-in.
- ATT-006: The system records check-in timestamps.
- ATT-007: Duplicate attendance records must be prevented.
- ATT-008: Attendance modifications must record the responsible administrator.

Attendance status:

- Present.
- Absent.
- Excused.

Business Rules:

- Attendance should reference an existing registration.
- Attendance cannot be recorded twice for the same user and event.
- Only authorized administrators can verify attendance.
- Historical attendance must be preserved.

Expected Output:

- Event participant list.
- Attendance management.
- Check-in functionality.
- Attendance status management.
- Attendance summary.

## 6.9 Admin Dashboard

Display operational statistics:

- Total users.
- Total communities.
- Active community members.
- Upcoming events.
- Total event registrations.
- Attendance statistics.
- Recent community activities.

All statistics must come from actual database records.

Do not use hardcoded dashboard values.

---

# 7. Database Design

## 7.1 Required Tables

| Table | Responsibility |
|---|---|
| users | User accounts |
| roles | Global application roles |
| user_roles | Global user-role relationship |
| communities | Community information |
| community_memberships | Community membership |
| running_schedules | Recurring schedules |
| events | Actual community events |
| event_registrations | Event registration records |
| event_attendances | Attendance records |

## 7.2 Relationship Overview

```text
USERS
  |
  +---- USER_ROLES ---- ROLES
  |
  +---- COMMUNITY_MEMBERSHIPS ---- COMMUNITIES
  |
  +---- EVENTS
  |
  +---- EVENT_REGISTRATIONS
  |
  +---- EVENT_ATTENDANCES

COMMUNITIES
  |
  +---- COMMUNITY_MEMBERSHIPS
  |
  +---- RUNNING_SCHEDULES
  |
  +---- EVENTS

RUNNING_SCHEDULES
  |
  +---- EVENTS

EVENTS
  |
  +---- EVENT_REGISTRATIONS
  |
  +---- EVENT_ATTENDANCES

EVENT_REGISTRATIONS
  |
  +---- EVENT_ATTENDANCES
```

The previously discussed Phase 1 ERD must be used as the initial database design reference.

## 7.3 Database Constraints

- Users must have unique email addresses.
- Communities must have unique slugs.
- A user can only have one membership per community.
- A user can only register once per event.
- An event can only have one attendance record per user.
- Attendance registration references must be unique when provided.
- All foreign keys must use appropriate indexes.
- Event capacity must be protected against concurrent requests.
- Timestamps must use consistent timezone handling.

## 7.4 Data Integrity

Preserve historical records.

Examples:

- Removing a member must not automatically delete historical registrations.
- Cancelling an event must not delete its registrations.
- Completing an event must not delete attendance records.
- Deactivating a user must not destroy historical information.

Use Laravel soft deletes where appropriate.

---

# 8. REST API Specification

## 8.1 General Requirements

Base URL:

`/api/v1`

All API responses must use JSON.

Authenticated endpoints must validate the current user and their permissions.

Use Laravel API Resources for standardized responses.

## 8.2 Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | /auth/login | Login |
| POST | /auth/logout | Logout |
| GET | /auth/me | Current user |

## 8.3 Users

| Method | Endpoint | Description |
|---|---|---|
| GET | /users | List users |
| POST | /users | Create user |
| GET | /users/{id} | User details |
| PUT | /users/{id} | Update user |
| PATCH | /users/{id}/status | Update user status |

## 8.4 Communities

| Method | Endpoint | Description |
|---|---|---|
| GET | /communities | List communities |
| POST | /communities | Create community |
| GET | /communities/{id} | Community details |
| PUT | /communities/{id} | Update community |
| GET | /communities/{id}/members | List members |
| POST | /communities/{id}/members | Add member |
| PATCH | /communities/{id}/members/{userId} | Update membership |
| DELETE | /communities/{id}/members/{userId} | Remove membership |

## 8.5 Schedules

| Method | Endpoint | Description |
|---|---|---|
| GET | /communities/{id}/schedules | List schedules |
| POST | /communities/{id}/schedules | Create schedule |
| GET | /schedules/{id} | Schedule details |
| PUT | /schedules/{id} | Update schedule |
| PATCH | /schedules/{id}/status | Update schedule status |
| DELETE | /schedules/{id} | Delete schedule if permitted |

## 8.6 Events

| Method | Endpoint | Description |
|---|---|---|
| GET | /communities/{id}/events | List events |
| POST | /communities/{id}/events | Create event |
| GET | /events/{id} | Event details |
| PUT | /events/{id} | Update event |
| PATCH | /events/{id}/status | Publish or cancel event |
| DELETE | /events/{id} | Delete draft event if permitted |

## 8.7 Registrations

| Method | Endpoint | Description |
|---|---|---|
| GET | /events/{id}/registrations | List registrations |
| POST | /events/{id}/registrations | Register for event |
| GET | /my/registrations | Current user registrations |
| GET | /registrations/{id} | Registration details |
| PATCH | /registrations/{id}/cancel | Cancel registration |

## 8.8 Attendance

| Method | Endpoint | Description |
|---|---|---|
| GET | /events/{id}/attendances | List attendance |
| POST | /events/{id}/attendances | Record attendance |
| PUT | /attendances/{id} | Update attendance |
| GET | /events/{id}/attendance-summary | Attendance summary |

Additional endpoints may be introduced when justified and documented.

## 8.9 Response Format

Successful response:

```json
{
  "success": true,
  "message": "Event retrieved successfully",
  "data": {
    "id": 1,
    "title": "Saturday Morning Run"
  },
  "meta": null
}
```

Validation error:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": {
    "title": [
      "The title field is required."
    ]
  }
}
```

HTTP status codes:

- 200: Successful request.
- 201: Resource created.
- 204: Successful request without response body.
- 400: Invalid request.
- 401: Unauthenticated.
- 403: Unauthorized.
- 404: Resource not found.
- 409: Business rule conflict.
- 422: Validation failure.
- 500: Internal server error.

---

# 9. Admin Dashboard Requirements

## 9.1 Navigation Structure

```text
Dashboard
│
├── User Management
│   ├── User List
│   └── User Details
│
├── Communities
│   ├── Community List
│   ├── Create Community
│   └── Community Details
│
├── Members
│   ├── Member List
│   └── Membership Management
│
├── Running Schedules
│   ├── Schedule List
│   └── Create Schedule
│
├── Events
│   ├── Event List
│   ├── Create Event
│   └── Event Details
│
└── Attendance
    ├── Participant List
    └── Attendance Management
```

## 9.2 UI/UX Requirements

- Responsive desktop and tablet layouts.
- Consistent spacing and typography.
- Reusable form components.
- Reusable data tables.
- Loading states.
- Empty states.
- Error states.
- Success notifications.
- Confirmation dialogs.
- Search and pagination.
- Clear validation feedback.

Navigation items must be displayed according to the current user's permissions.

---

# 10. Security Requirements

**SEC-001:** Use secure Laravel authentication.

**SEC-002:** Enforce authorization on all protected resources.

**SEC-003:** Use Form Requests for input validation.

**SEC-004:** Use Eloquent or parameterized database queries.

**SEC-005:** Prevent cross-community data access.

**SEC-006:** Never expose passwords or sensitive credentials in API responses.

**SEC-007:** Implement rate limiting for authentication and sensitive endpoints.

**SEC-008:** Record administrators responsible for important operations.

**SEC-009:** Do not expose internal stack traces or database credentials in production responses.

---

# 11. Non-Functional Requirements

## Performance

- Use pagination.
- Avoid N+1 query problems.
- Use eager loading.
- Add database indexes.
- Load only necessary relationships.
- Use database transactions for critical operations.

## Maintainability

- Follow Laravel conventions.
- Maintain consistent naming.
- Separate business logic from controllers.
- Use reusable React components.
- Maintain clear module boundaries.
- Keep configuration out of hardcoded source code.

## Scalability

The architecture should support:

- Multiple communities.
- Increasing numbers of users.
- Increasing event registrations.
- Future mobile clients.
- Future Strava integration.
- Future activity management.

## Reliability

- Handle errors gracefully.
- Preserve data consistency.
- Prevent duplicate registrations.
- Prevent duplicate attendance.
- Handle concurrent registration requests safely.

---

# 12. Testing Requirements

Testing is mandatory before Phase 1 is considered complete.

## 12.1 Unit Tests

Test business logic:

- Event registration eligibility.
- Event capacity validation.
- Membership permission rules.
- Registration cancellation.
- Attendance status transitions.

## 12.2 Feature Tests

Test complete HTTP workflows:

- Login and logout.
- User CRUD.
- Community CRUD.
- Membership management.
- Schedule CRUD.
- Event CRUD.
- Event registration.
- Attendance management.

## 12.3 Authorization Tests

Verify:

- Unauthenticated users cannot access protected resources.
- Members cannot access administrative functionality.
- Community Admin cannot manage unrelated communities.
- Community Owner can manage their community.
- Super Admin can manage platform resources.
- Users cannot access another user's private registration information.

## 12.4 Edge Case Tests

1. Registering for a full event.
2. Registering twice for the same event.
3. Registering after the deadline.
4. Registering for a cancelled event.
5. Cancelling an already cancelled registration.
6. Checking in a user who has not registered.
7. Checking in the same user twice.
8. Removing a member with historical registrations.
9. Updating a completed event.
10. Concurrent registration when only one capacity slot remains.

---

# 13. Implementation Plan

The agent must implement the project incrementally.

## Stage 1 — Project Initialization & Foundation

Tasks:

- Inspect the working directory.
- Create the `awurun` directory if it does not exist.
- Initialize Laravel inside `awurun/administrator`.
- Install the React + Inertia starter kit.
- Configure TypeScript and Tailwind CSS.
- Configure MySQL.
- Configure environment variables.
- Verify the application can run.
- Verify frontend build.
- Verify database connectivity.
- Review the generated project structure.

Expected Output:

- Initialized Laravel application.
- Working Inertia React integration.
- Working MySQL connection.
- Working local development environment.
- Initial project documentation.

Important:

Do not overwrite existing files or projects.

## Stage 2 — Database & Domain Models

Tasks:

- Create database migrations.
- Define primary and foreign keys.
- Define indexes and unique constraints.
- Implement Eloquent models.
- Implement Eloquent relationships.
- Define PHP enums where appropriate.
- Create factories and seeders.

Expected Output:

- Complete Phase 1 database schema.
- Working migrations.
- Eloquent relationships.
- Development seed data.
- Database documentation.

## Stage 3 — Authentication & Authorization

Tasks:

- Implement authentication.
- Implement API authentication.
- Implement global roles.
- Implement community-level permissions.
- Implement Laravel Policies.
- Protect administrative routes.
- Protect API endpoints.

Expected Output:

- Working authentication.
- Working authorization.
- Verified access control.
- Automated authorization tests.

## Stage 4 — Core Business Modules

Implementation order:

1. User Management.
2. Community Management.
3. Membership Management.
4. Running Schedule Management.
5. Event Management.
6. Event Registration.
7. Event Attendance.

For each module, implement:

- Model.
- Migration.
- Form Request.
- Service or Action class where appropriate.
- Controller.
- Policy.
- API Resource.
- API routes.
- Admin dashboard interface.
- Automated tests.

Expected Output:

Each module must be independently functional and tested before moving to the next module.

## Stage 5 — Admin Dashboard

Tasks:

- Implement dashboard layout.
- Implement sidebar navigation.
- Implement reusable components.
- Implement dashboard statistics.
- Implement user management pages.
- Implement community pages.
- Implement membership pages.
- Implement schedule pages.
- Implement event pages.
- Implement attendance pages.

Expected Output:

A functional administrative dashboard connected to real backend data.

## Stage 6 — REST API Finalization

Tasks:

- Review API versioning.
- Standardize response structures.
- Verify API authentication.
- Verify authorization.
- Implement pagination.
- Implement search and filters.
- Document API endpoints.
- Verify mobile-client compatibility.

Expected Output:

A documented and testable REST API ready for future React Native integration.

## Stage 7 — Quality Assurance

Tasks:

- Run automated tests.
- Resolve failing tests.
- Review database constraints.
- Review security implementation.
- Review authorization boundaries.
- Review API responses.
- Test major administrative workflows.
- Verify production build.

Expected Output:

A stable Phase 1 implementation with documented test results.

## Stage 8 — Deployment Preparation

Tasks:

- Prepare production environment.
- Prepare database migration procedure.
- Configure environment variables.
- Configure storage and permissions.
- Configure application caching.
- Prepare deployment documentation.
- Prepare backup and recovery recommendations.

Expected Output:

A deployment-ready application and operational documentation.

---

# 14. Expected Deliverables

## 14.1 Source Code

- Laravel backend.
- MySQL migrations.
- Eloquent models.
- Controllers.
- Form Requests.
- Services or Actions.
- Policies.
- API Resources.
- REST API routes.
- Inertia React dashboard.
- Automated tests.

## 14.2 Documentation

Required documentation:

```text
administrator/
└── docs/
    ├── README.md
    ├── architecture.md
    ├── database/
    │   ├── erd.md
    │   └── schema.md
    ├── api/
    │   └── api-documentation.md
    ├── modules/
    │   ├── authentication.md
    │   ├── users.md
    │   ├── communities.md
    │   ├── memberships.md
    │   ├── schedules.md
    │   ├── events.md
    │   ├── registrations.md
    │   └── attendance.md
    ├── testing/
    │   └── test-report.md
    └── deployment/
        └── deployment-guide.md
```

## 14.3 Testing Report

Must include:

- Test case.
- Expected result.
- Actual result.
- Pass/fail status.
- Known limitations.
- Outstanding issues.

Do not claim tests passed unless they were actually executed successfully.

---

# 15. Definition of Done

Phase 1 is complete only when:

| Requirement | Completion Criteria |
|---|---|
| Project Initialization | Laravel exists inside `awurun/administrator` |
| Authentication | Login and logout work |
| Authorization | Roles and community permissions are enforced |
| User Management | User CRUD works |
| Community Management | Community CRUD works |
| Membership | Member management works |
| Schedule | Recurring schedule management works |
| Events | Event management works |
| Registration | Member registration works |
| Attendance | Check-in and attendance work |
| Dashboard | Statistics use real database data |
| REST API | Versioned endpoints work |
| Database | MySQL migrations and relationships are correct |
| Security | Authorization and validation tests pass |
| Testing | Critical workflows have automated tests |
| Documentation | Technical documentation is available |
| Deployment | Application can be deployed using documented procedures |

A visually complete dashboard is not sufficient if underlying business logic is incomplete.

---

# 16. Future Development Compatibility

Phase 1 must establish a foundation for the following phases.

## Phase 2 — Strava Integration

Future entities:

- strava_accounts
- activities
- activity_metrics
- activity_sources

Features:

- Strava OAuth.
- Activity synchronization.
- Activity history.
- Community activity claiming.
- Admin verification.
- Personal running statistics.

## Phase 3 — Native GPS Tracking

Future entities:

- activity_locations
- GPS route data.
- Activity metrics.

Features:

- Start, pause, resume, finish.
- GPS tracking.
- Background location.
- Offline storage.
- Distance and pace calculation.
- Optional Strava upload.

## Phase 4 — Community Engagement

Features:

- Pelari Kalcer leaderboard.
- Distance ranking.
- Speed ranking.
- Consistency ranking.
- Personal achievements.
- Community milestones.
- Running challenges.
- Push notifications.
- Community analytics.

## Phase 5 — Payment Gateway

Future entities:

- payments.
- transactions.
- payment_methods.
- refunds.

Features:

- Paid event registration.
- Payment status.
- Transaction history.
- Refund management.
- Payment reconciliation.

These are architectural considerations only. They must not be implemented during Phase 1.

---

# 17. Instructions for the Coding Agent

## 17.1 Mandatory Rules

1. Use Laravel PHP.
2. Use MySQL.
3. Use Inertia.js with React and TypeScript.
4. Initialize the Laravel project inside `awurun/administrator`.
5. Do not place Laravel files directly in the `awurun` root.
6. Do not create nested duplicate project directories.
7. Preserve existing files.
8. Follow Laravel conventions.
9. Do not introduce unnecessary microservices.
10. Do not use Rust.
11. Do not implement out-of-scope features.
12. Prioritize backend correctness and data integrity.
13. Maintain automated tests and documentation.

## 17.2 Implementation Workflow

For each development stage:

1. Analyze requirements.
2. Identify affected modules.
3. Propose implementation details.
4. Identify dependencies and risks.
5. Implement incrementally.
6. Run relevant tests.
7. Fix issues.
8. Update documentation.
9. Report completed work.

Do not implement the entire project in one large operation.

## 17.3 Decision-Making

If a requirement is ambiguous:

- Inspect the existing implementation first.
- Check related business rules.
- Prefer the simplest maintainable solution.
- Document assumptions.
- Do not silently introduce new business behavior.
- Ask for clarification when ambiguity affects database architecture, authorization, or critical workflows.

## 17.4 Final Reporting

At the end of every implementation stage, provide:

- Summary of completed work.
- Files created or modified.
- Database changes.
- API endpoints implemented.
- Tests executed and results.
- Known limitations.
- Remaining tasks.
- Recommended next implementation stage.

The agent must distinguish between implemented, partially implemented, and not implemented features.

---

# 18. Initial Execution Request

Begin with **Stage 1 — Project Initialization & Foundation**.

The coding agent is explicitly responsible for initializing the project.

Target directory:

`awurun/administrator`

First inspect the working directory and determine whether the target path already exists.

Then:

1. Initialize Laravel in the correct directory.
2. Install the React + Inertia starter kit.
3. Configure TypeScript and Tailwind CSS.
4. Configure MySQL.
5. Verify database connectivity.
6. Verify the application can run.
7. Verify the frontend build.
8. Document the initial architecture.
9. Report the installed dependency versions.

Do not implement all business modules immediately.

After initialization, provide a project analysis report and proceed to Stage 2.

**Primary Objective:**

Deliver a maintainable, secure Laravel application that serves as the foundation of the Awurawurun ecosystem.

---

**END OF PHASE 1 PRD — VERSION 3.0.0**

**Project Direction:** Laravel PHP · MySQL · Inertia + React · Backend First · API Ready · Mobile Compatible · Future Extensible