# TTCL / NexRally web-to-mobile parity

The current TTCL main source was reviewed: web route inventory (`client/src/App.tsx`), navigation (`SiteLayout.tsx`), organisation management (`OrganisationsPage.tsx`), match desk and mini tournament API routers. Native API mappings remain on the existing bearer-token client. The app now has a hybrid workspace for complex operations; it is not a claim that every workflow has been reimplemented in React Native.

| Domain | Native app | Full web workspace |
|---|---|---|
| Public events, announcements, rankings, gallery | Existing public read screens, native gallery photo viewer | Gallery including videos; web navigation provides other public sections |
| Authentication, profile, registration | Existing mobile token lifecycle, forms, payment and QR | Website login, independent session |
| Mini tournaments | Organisation/tournament list, personal and tournament-level performance | Creation, entry search, new players, draw formats, scoring, approvals and rounds |
| Match desk | Assigned event list, match list, phase filters, polling | Draws, match assignment, point-by-point scoring, undo, official approvals, umpire credit/review |
| Super Admin / Tournament Admin | Existing overview and selected native management modules | All 17 dashboard modules, subject to web/API permission checks |
| Organisations | Native list/details, Super Admin-only editing and administrator assignment | Membership, availability, settings, tournament creation and management |
| Volunteer | Existing native QR/manual check-in and coupon flows | Web volunteer desk available via full website navigation |
| Legal | Native navigation entry points | Privacy and terms |

## API contract

- `GET /api/officiating/events`, `GET /api/officiating/events/{event_id}` return server-scoped match events and fixtures.
- `GET /api/mini-tournaments/organisations`, `GET /api/mini-tournaments?organisation_id=...`, `GET /api/mini-tournaments/{id}/performance`, `GET /api/mini-tournaments/me/performance` populate native views. No client-generated results or local ranking calculations are used.
- Hybrid operations use the canonical existing website directly and its cookie/CSRF flow. Native bearer tokens, passwords and refresh tokens are never copied to or injected into the WebView. The embedded browser is isolated and requires website sign-in; backend authorization remains authoritative. External links are not part of the privileged workspace.
- For UAT configure matching `EXPO_PUBLIC_API_BASE_URL` and `EXPO_PUBLIC_WEB_BASE_URL`. Non-production API builds cannot default to the production workspace. Never test destructive workflows using live production data.

## Verification and remaining work

Run `npm ci`, `npm run typecheck`, `npm test`, and `npx expo export --platform all` to validate JS bundles. Verify an Android and iOS development build on actual devices, then run the web and native role matrix using isolated UAT users. Verify website sign-in inside the WebView, camera/file picker, redirects, external payment links, offline/reconnect, score submission and undo, and account switching before release. Native complex admin actions, native live scoring and native video playback remain future work; the web workspace is the current available implementation. Native device and UAT mutations must be verified separately from JS compilation.
