# TrackIntern backend

This backend uses Firebase Authentication for password storage and sign-in, and Cloud Firestore for user profiles. Passwords are never stored in Firestore. User profiles live in the `users` collection, keyed by Firebase Authentication UID, with `email`, `displayName`, `role`, and `createdAt` fields.

## Setup

1. Create a Firebase project and enable **Authentication > Email/Password**.
2. Create a Cloud Firestore database in that project.
3. Create a service account for the backend and keep its JSON key private.
4. Copy `.env.example` to `.env`, then set `FIREBASE_PROJECT_ID`, `FIREBASE_WEB_API_KEY`, and `GOOGLE_APPLICATION_CREDENTIALS` to your project values and service-account file path. Keep the API on port `3001` while the React development server uses port `3000`.
5. Deploy `firestore.rules` to the project so clients cannot read or modify profiles directly.
6. Install dependencies with `npm install --prefix backend` (Node.js 18 or newer).
7. Start the API with `npm --prefix backend start`, then start the React app in a second terminal with `npm start`. The React development server proxies `/api` requests to the API on port `3001`.

The service account key and `.env` must not be committed or exposed to the browser.
Attendance records are stored in the `attendance` collection under a user-and-date document ID; only authenticated users can create or read their own daily check-in through the API.

## Endpoints

- `POST /api/auth/register` — JSON `{ "email": "...", "password": "...", "displayName": "..." }`. Creates a regular user and profile.
- `POST /api/auth/login` — JSON `{ "email": "...", "password": "..." }`. Returns Firebase ID and refresh tokens plus the account role.
- `GET /api/auth/me` — requires `Authorization: Bearer <idToken>`. Returns the signed-in user's profile and role.
- `GET /api/users` — requires `Authorization: Bearer <idToken>`. Lists other registered users with their email and display name.
- `GET /api/attendance/today` — requires `Authorization: Bearer <idToken>`. Returns whether the signed-in user has checked in for the current UTC date.
- `POST /api/attendance/check-in` — requires `Authorization: Bearer <idToken>`. Registers the signed-in user's check-in once per UTC date; repeats return the original check-in.

Public registration always creates a `user`; it cannot choose an admin role. To grant admin privileges, first register the account, then run `npm run set-admin -- admin@example.com` from this folder using the configured service account. Admin claims are included after the account signs in again.

## Firestore security

Keep profile access on the backend, which uses the privileged Admin SDK. The included rules deny direct client access to profile documents; do not rely on the profile's `role` field for authorization. Admin-only API actions should verify the ID token and check the `role` custom claim on the server.
