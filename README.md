# ScholarSync — Student Event Management System

*Learn. Connect. Participate. Grow.*

ScholarSync is a full-stack student event management platform built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Vite**, and **Express**.

## Visual Identity
- **Burgundy:** `#6B0F1A`
- **Dusty Rose:** `#D17B8F`
- **Ivory:** `#F8EFE6`
- **Charcoal:** `#3E1F1F`
- **Champagne:** `#E7C9A9`
- Typography: **Playfair Display** (editorial headings), **Manrope** (interface), **JetBrains Mono** (codes & tabular metrics).
- Full coordinated Light and Dark modes.

## Key Portals
- **Public Portal:** Landing page, Explore Events, Event Details, Student Event Calendar (Month/Week/Day + `.ics`), Certificate Verification (`/verify/:code`), About, Contact, FAQ, Privacy, Terms.
- **Student Portal (`/student`):** Dashboard, Explore Events, My Registrations, Digital QR Pass, Event Calendar, Event Planner, My Certificates (PDF download), Saved Events, Notifications, Profile, Settings.
- **Admin Portal (`/admin`):** Dashboard Analytics, Event CRUD, Manage Students, Event-Wise Registrations, QR Attendance Scanner (camera + manual), Certificate Management (issue/revoke), Announcements, Reports (CSV & PDF), Audit Logs, Settings.

## Running Locally
```bash
npm install
npm run dev
```
For production build:
```bash
npm run build
npm start
```

## Demo / Preview Mode Notice
Because no external cloud database is attached in this environment, ScholarSync runs in a clearly labelled **Demo / Preview Mode** backed by a local file store (`data/store.json`) with seeded student events, club showcases, students, registrations, certificates, event prep tasks, and announcements. Passwords are hashed with salted `scrypt`, sessions use HMAC-signed `HttpOnly` cookies, and server-side RBAC guards every protected route.

## Documentation
- `/docs/ARCHITECTURE_AND_SRS.md` — SRS, architecture, and Mermaid diagrams (Use Case, Class, Sequence, Activity, ER, DFD).
- `/docs/API_AND_DATABASE.md` — Target PostgreSQL DDL, REST API reference, and Requirements Traceability Matrix.
- `/docs/TESTING_AND_DEPLOYMENT.md` — Test case matrix and deployment guide.
