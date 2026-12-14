# ScholarSync — Testing Matrix & Deployment Guide

## 1. Functional Test Case Matrix
This matrix defines the core end-to-end test scenarios covering ScholarSync workflows. Tests marked **Planned / Manual** should be executed against the running preview server or CI suite prior to institutional rollout.

| ID | Module | Scenario | Expected Result | Status |
| --- | --- | --- | --- | --- |
| TC01 | Auth | Unauthenticated request to `/api/admin/dashboard` | Returns HTTP `401 Unauthorized` | Planned / Manual |
| TC02 | Auth | Student accesses `/admin` route | Redirected to `/access-denied` | Planned / Manual |
| TC03 | Auth | Student registers with duplicate email | Returns `409 Conflict` with clear error | Planned / Manual |
| TC04 | Discovery | Filter Explore Events by category & mode | Displays only matching published events | Planned / Manual |
| TC05 | Event Details | Non-registered visitor views online event | `meetingLink` is hidden by the API | Planned / Manual |
| TC06 | Registration | Student registers for event with open seats | Registration `confirmed`, unique code & QR generated | Planned / Manual |
| TC07 | Registration | Student registers twice for same event | Duplicate rejected cleanly (`409`) | Planned / Manual |
| TC08 | Waitlist | Event at capacity (`evt_cyber_workshop`, cap=2) | 3rd registrant placed on `waitlisted` queue | Planned / Manual |
| TC09 | Waitlist | Confirmed student cancels full event | Earliest waitlisted student auto-promoted to `confirmed` | Planned / Manual |
| TC10 | Pass | Open Digital Pass `/student/registrations/:id/pass` | Renders QR code, registration code, venue, print button | Planned / Manual |
| TC11 | Attendance | Admin scans valid QR / enters registration code | Attendance recorded once, summary increments | Planned / Manual |
| TC12 | Attendance | Admin scans already-checked-in pass | Duplicate rejected with warning message | Planned / Manual |
| TC13 | Planner | Create, toggle, filter, and delete event prep task | Progress percentage recalculates and persists | Planned / Manual |
| TC14 | Calendar | Switch Month / Week / Day views and export `.ics` | Valid `.ics` file downloads with event details | Planned / Manual |
| TC15 | Certificates | Issue certificate for attended student | Unique `CERT-SS-2026-XXXX` generated, notification sent | Planned / Manual |
| TC16 | Certificates | Verify valid code at `/verify/CERT-SS-2026-PY01` | Shows formal verified status and student/event metadata | Planned / Manual |
| TC17 | Certificates | Revoke issued certificate & re-verify | Verification page displays `Revoked` warning | Planned / Manual |
| TC18 | Admin | Create announcement targeting all students | Students see new entry in Notifications inbox | Planned / Manual |
| TC19 | Admin | Export CSV & PDF report from `/admin/reports` | Clean downloadable files with live aggregated metrics | Planned / Manual |
| TC20 | Theme | Toggle Light / Dark mode across pages | Coordinated espresso-burgundy dark palette, no blue/green/orange | Planned / Manual |

## 2. Deployment Guide

### A. Current Preview Mode (Local Express + JSON Store)
```bash
npm install
npm run build
npm start
```
The Express server (`server.ts`) serves both `/api/*` and the compiled Vite SPA from `dist/` on port `3000`. The preview datastore automatically initializes at `data/store.json` on first startup.

**Environment Variables (`.env.example`):**
- `PORT` — HTTP port (default `3000`)
- `SESSION_SECRET` — HMAC secret for signing session cookies (auto-generated ephemerally in dev if omitted; **must** be set to a strong random string in production)
- `APP_URL` — Public base URL for links and certificates

### B. Production Deployment (Recommended Architecture)
1. **Database:** Provision a managed PostgreSQL instance (e.g., Supabase, Neon, RDS, or Cloud SQL) and apply the DDL in `/docs/API_AND_DATABASE.md`.
2. **Backend:** Replace `server/store.ts` JSON reads/writes with parameterized PostgreSQL queries inside database transactions (`SELECT ... FOR UPDATE` on event capacity checks).
3. **Email Delivery:** Connect SMTP / Resend / SendGrid for verification emails, password resets, waitlist promotions, and certificate issuance alerts.
4. **Hosting:** Deploy the container or Node.js service to Railway, Render, Fly.io, or Cloud Run with HTTPS enforced and `Cookie` `secure: true`.
5. **Backups & Monitoring:** Enable automated daily database backups, structured request logging, and rate limiting on `/api/auth/*`.
