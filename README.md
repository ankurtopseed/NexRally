# TTCL Mobile

A native Android/iOS Expo application for Table Tennis Corporate League players.

## Setup

Install dependencies with `npm install`, then run `npm start`. The app defaults to the API at `https://api.ttcl.co.in`. To use another backend, copy `.env.example` to `.env`, set `EXPO_PUBLIC_API_BASE_URL` to its origin, and restart Expo. The older `EXPO_PUBLIC_API_URL` is supported if the new variable is unset. Physical devices cannot use the development computer's `localhost`. Production builds require HTTPS. Expo public environment variables are embedded at build time; rebuild after changing them.

Run `npm run typecheck` and `npm test` for validation. EAS build profiles are in `eas.json`.

## Backend integration

The deployed FastAPI contract is available at `https://api.ttcl.co.in/api/docs`. The app uses:

- `POST /api/auth/register` (multipart player fields), `POST /api/auth/verify-email`, mobile login/refresh/logout, `GET /api/auth/me`, forgot/reset password, and `PUT /api/auth/password`.
- `PUT /api/players/me`, profile photo upload, player QR read/rotation, registrations, pending-payment status, and ticket reads.
- Events, event matches, published draws, rankings with year/organisation/category filters, gallery, announcements, public organisations, membership, package orders, and volunteer assignment/check-in APIs.
- Super-admin-only announcement authoring uses the existing announcement CRUD/publish routes. Volunteer QR scanning and manual attendee lookup use the existing assignment-scoped endpoints.

Tournament details are derived from the events list because the API does not expose a single-event GET. The events endpoint currently returns at most 200 items. Payment references are submissions for independent server-side settlement review and are never treated as proof of payment.
- `GET /api/public/stats`, `GET /api/public/settings`, and `GET /api/public/sponsors` for the home, about, and sponsors pages.

The updated backend must be deployed with migration `0019_mobile_refresh_tokens` applied before mobile sign-in works. Configure `MOBILE_ACCESS_TOKEN_MINUTES=15` and `MOBILE_REFRESH_TOKEN_DAYS=30` on the backend, keeping the existing JWT signing secret unchanged.

Native authentication uses bearer access tokens and rotating refresh tokens stored together in Expo SecureStore. Concurrent expired requests share one refresh. Successful logout revokes the backend session. Expo web holds tokens in memory only, so reloading requires signing in again; it does not persist tokens in browser storage. Sign-in handles verification/reset tokens when routed to the corresponding query parameter; association of backend email URLs with installed apps still requires platform/staging verification. No database credentials or service keys belong in the app.

The gallery displays images; backend videos are not currently supported. The home screen does not invent player statistics the API does not supply.

Navigation mirrors the web app's `SiteLayout` rules. Events, Announcements, Rankings and Gallery are public; Home and About are shown only to signed-out visitors (signed-in users are redirected to Profile, as on the web). Signed-in non-organisation-admins see Join organisation; organisation admins see the Organisations management tab; volunteers and super admins see Volunteer check-in; super admins see the announcement dashboard. The organisation package screen is reached from sign-up, join-organisation and profile links rather than the nav, matching the web. Events can be filtered by upcoming, ongoing, completed, and cancelled status using the backend's event status filter. The backend still enforces every permission.

The app uses TTCL's dark visual palette and respects the operating-system reduced-motion setting for supported animations. The acceptance matrix and outstanding work are in [docs/mobile-app-implementation-checklist.md](./docs/mobile-app-implementation-checklist.md); Android/iOS builds, device camera tests, and all mutation flows still require staging validation.

The optional Expo web build requires its exact origin in backend `FRONTEND_ORIGINS` and CORS permission for the `Authorization` header. Native requests do not use browser CORS. Mobile requests omit cookies and do not require CSRF tokens.
