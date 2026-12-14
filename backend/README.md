# TrackIntern backend

The API uses a local SQLite database for accounts and application data. Passwords are hashed with Node.js `scrypt`; access and refresh tokens are random, and only their hashes are stored. The backend does not require Firebase.

## Setup

Requirements: Node.js 22.13 or newer. The backend uses Node's built-in `node:sqlite` driver.

1. Copy `.env.example` to `.env` if you need to change the defaults.
2. `SQLITE_DATABASE_PATH` selects the SQLite database file. By default, the backend creates `backend/data/trackintern.sqlite`.
3. Install dependencies with `npm install --prefix backend`.
4. Start the API with `npm --prefix backend start`, then start the student app with `npm start`, the HR portal with `npm run start:hr`, and the admin portal with `npm run start:admin` in separate terminals.

The SQLite database, backups, and `.env` are local data/configuration and should not be committed. SQLite uses WAL mode and coordinates concurrent connections to the same database file. While the API is running, it creates a daily backup at local midnight and retains the latest seven dated backups. `SQLITE_BACKUP_DIR` changes the default `backend/backups` folder. The automatic schedule pauses while the backend is stopped.

To grant administrator access, first register the account, then run `npm --prefix backend run set-admin -- username`.

The first administrator registration imports the starter internship catalog into SQLite. The student portal then displays open database listings, so administrator changes to jobs are reflected in the student portal.

To create a company-scoped HR invitation, first add the company in the admin portal, then run `npm --prefix backend run create:hr-invite -- "Company name"` and share the one-time code with the HR account holder. Invitations expire after seven days.

To make a consistent database backup without overwriting an existing file, run `npm --prefix backend run backup -- C:\backups\trackintern.sqlite`.

## Authentication

- `POST /api/auth/register` — JSON `{ "username": "...", "password": "..." }`. Creates a regular user and profile. Usernames are 3-30 letters, numbers, periods, underscores, or hyphens; uniqueness is case-insensitive. Passwords must be at least 8 characters. Legacy email-based registration remains available to existing integrations.
- `POST /api/auth/login` — JSON `{ "username": "...", "password": "..." }`. Signs in regular user accounts and sets HttpOnly access and refresh cookies. Administrator and HR accounts must use their separate login routes.
- `POST /api/auth/hr-register` — JSON `{ "inviteCode": "...", "username": "...", "password": "..." }`. Creates an HR account for the company assigned to an unused invitation.
- `POST /api/auth/hr-login` — same credentials format; only issues a session for an HR account.
- `POST /api/auth/refresh` — rotates the HttpOnly cookies using the refresh cookie.
- `POST /api/auth/logout` — revokes the current session and clears authentication cookies.
- `GET /api/auth/me` — requires the access cookie. Returns the current user's profile.
- `GET /api/users` — any signed-in user; lists up to 100 public profiles (`?limit=50`) for the people and messaging screens.
- `GET /api/users/:uid` — user may read their own profile; administrators may read any profile.
- `PATCH /api/users/:uid` — user may update their own `displayName`; administrators may update any profile's `displayName`.
- `GET /api/admin/users` — administrator; lists intern accounts and linked-activity counts.
- `PATCH /api/admin/users/:uid` — administrator; set `{ "isActive": false }` to deactivate or `true` to reactivate an intern account. Deactivation revokes its sessions.
- `DELETE /api/admin/users/:uid` — administrator; permanently removes an intern account only when it has no applications, attendance records, or conversations. Otherwise the account can be deactivated.
- `GET /api/admin/companies` — administrator; lists companies with job, HR, invitation, and application counts.
- `POST /api/admin/companies` — administrator; add a company with `{ "name": "..." }`.
- `PATCH /api/admin/companies/:id` — administrator; set `{ "status": "active" }` or `{ "status": "archived" }`. Archiving closes its open jobs.
- `DELETE /api/admin/companies/:id` — administrator; permanently removes only an unreferenced company. Referenced companies should be archived.

Public registration always creates a regular `user`; callers cannot assign roles. Browser authentication cookies are `HttpOnly` and `SameSite=Strict`, and are marked `Secure` in production. Registration, login, and refresh endpoints are rate-limited.

## Categories and internships

All routes require the access cookie. Regular signed-in users can list categories and view open internships. Only administrators can create, edit, close, or delete categories and internships, and view closed listings.

- `GET /api/categories` — list categories (`?limit=50`).
- `POST /api/categories` — administrator; JSON `{ "name": "...", "description": "..." }`.
- `PATCH /api/categories/:id` — administrator; update `name` and/or `description`.
- `DELETE /api/categories/:id` — administrator; returns `409` if internships still reference the category.
- `GET /api/internships` — list open internships. Administrators may pass `?status=open`, `?status=closed`, or `?status=all`; either role may filter by `categoryId` and set `limit`.
- `GET /api/internships/:id` — view a listing; regular users can only view open listings.
- `POST /api/internships` — administrator; requires `title`, `organization`, `categoryId`, and `description`. The organization links to an active company record, creating one if needed. Optional fields: `location`, `requirements` (string array), `applicationUrl` (HTTP/HTTPS), `deadline` (`YYYY-MM-DD`), and `status` (`open` or `closed`).
- `PATCH /api/internships/:id` — administrator; update supplied listing fields.
- `DELETE /api/internships/:id` — administrator; permanently deletes a listing without applications, otherwise closes it to preserve the applicant history.

## Internship applications

Students can apply to an open database internship once. The API records an application snapshot and company link so HR can review the application even if the listing is later closed. Applications may include an optional PDF, DOC, or DOCX resume (maximum 10 MB), stored privately under `backend/data/resumes` by default. `RESUME_STORAGE_PATH` can override that location; resume files are not served as public static files.

- `POST /api/applications` — student; multipart form with `internshipId` and optional `resume` file. Starts in `Applied`; duplicate applications return `409`.
- `GET /api/applications` — students see their own applications, HR accounts see applications for their assigned company, and administrators retain their separate existing view. Supports `limit` (up to 100), `offset`, and an optional status filter. The response includes total and per-status counts and whether a resume is attached.
- `GET /api/applications/:id/resume` — the applicant or HR account assigned to the application's company may download the private resume.
- `PATCH /api/applications/:id` — HR may update application status only for their assigned company; administrators retain their existing ability to update statuses.

## Attendance

All routes require an access token. Administrators manage all attendance records; regular users can only read their own.

- `GET /api/attendance` — list records; administrators may filter by `userId`, all users may filter by `date` (`YYYY-MM-DD`) or `month` (`YYYY-MM`), and either may set `limit` and `offset`. Responses include `total`; records include the associated username and display name.
- `GET /api/attendance/:id` — read a record if authorized.
- `POST /api/attendance` — administrators can record any user's attendance using `{ "userId": "...", "date": "YYYY-MM-DD", "status": "present|absent|late|excused", "note": "..." }`. Regular users may submit their own `present` attendance using `{ "date": "YYYY-MM-DD" }`; the server derives their user ID from the authenticated session. A user can have one record per date; duplicates return `409`.
- `PATCH /api/attendance/:id` — administrator; update `status` and/or `note`. The user and date are immutable.
- `DELETE /api/attendance/:id` — administrator.

## Direct messaging

All routes require an access token. Conversations are one-to-one, and only the two participants can read or send messages.

- `GET /api/conversations` — list the current user's conversations (`?limit=50`).
- `POST /api/conversations` — start or retrieve a conversation; JSON `{ "recipientUid": "..." }`.
- `GET /api/conversations/:id/messages` — list the most recent messages (`?limit=50`).
- `POST /api/conversations/:id/messages` — send a message; JSON `{ "text": "..." }`.

The database stores users, companies, categories, internships, applications, attendance, conversations, messages, and token sessions. Existing organization names are migrated into linked company records; existing intern accounts remain active. Attendance proof images remain a local preview in the browser and are not uploaded or stored. Roles are read from the database, never from client-supplied values. The API accepts JSON request bodies up to 20 KB; list endpoints accept `limit` values from 1 to 100. `/api/health` is a liveness check.

Existing Firebase accounts and records are not imported. Existing SQLite email accounts are migrated by using the email's local part as the username; their email addresses, password hashes, related records, and administrator roles are preserved. Existing username databases gain an optional email column. New username-based accounts do not require an email address.

## Tests

Run the backend's built-in Node.js tests with `npm --prefix backend test`.
