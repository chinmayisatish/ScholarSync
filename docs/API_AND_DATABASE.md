# ScholarSync — Database Schema, REST API & Traceability Matrix

## 1. Storage Mode Notice
- **Current Preview Mode:** The running application uses a local file-backed JSON datastore (`data/store.json`) managed by `server/store.ts`. This enables full end-to-end persistence of events, registrations, attendance, certificates, tasks, notifications, announcements, and audit logs across server restarts without requiring external cloud credentials.
- **Production Target Schema:** Below is the normalized PostgreSQL DDL blueprint for migrating to a managed relational database.

## 2. Target PostgreSQL Schema (Production Blueprint)
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('student', 'admin')),
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  usn TEXT UNIQUE,
  college TEXT,
  department TEXT,
  semester SMALLINT CHECK (semester BETWEEN 1 AND 8),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  description TEXT
);

CREATE TABLE events (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  department TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('Offline', 'Online', 'Hybrid')),
  venue TEXT NOT NULL,
  meeting_link TEXT,
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  registration_deadline TIMESTAMPTZ NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  eligibility TEXT,
  status TEXT NOT NULL CHECK (status IN ('draft','published','cancelled','completed','archived')),
  cover_image TEXT,
  agenda JSONB NOT NULL DEFAULT '[]',
  speakers JSONB NOT NULL DEFAULT '[]',
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE registrations (
  id UUID PRIMARY KEY,
  registration_code TEXT UNIQUE NOT NULL,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('confirmed','waitlisted','cancelled','completed')),
  qr_token TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, user_id)
);

CREATE TABLE attendance (
  id UUID PRIMARY KEY,
  registration_id UUID UNIQUE NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  marked_by UUID NOT NULL REFERENCES users(id),
  method TEXT NOT NULL CHECK (method IN ('qr', 'manual')),
  marked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE certificates (
  id UUID PRIMARY KEY,
  verification_code TEXT UNIQUE NOT NULL,
  event_id UUID NOT NULL REFERENCES events(id),
  user_id UUID NOT NULL REFERENCES users(id),
  status TEXT NOT NULL CHECK (status IN ('issued', 'revoked')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_reason TEXT,
  UNIQUE (event_id, user_id)
);

CREATE TABLE study_tasks (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  due_date DATE NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('high','medium','low')),
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE saved_events (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, event_id)
);

CREATE TABLE notifications (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  kind TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE announcements (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  target TEXT NOT NULL,
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY,
  actor_id UUID REFERENCES users(id),
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

## 3. REST API Reference (`server.ts`)

### Public Endpoints
| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/statistics` | Aggregated public campus metrics |
| `GET` | `/api/categories` | Event category definitions |
| `GET` | `/api/events` | Published/completed events with search & filter query params |
| `GET` | `/api/events/:id` | Event details (`meetingLink` gated to admins or confirmed registrants) |
| `GET` | `/api/certificates/verify/:code` | Public certificate authenticity verification |
| `POST` | `/api/contact` | Submit contact inquiry |

### Authentication Endpoints
| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/auth/me` | Resolve current authenticated session |
| `POST` | `/api/auth/register` | Create student account |
| `POST` | `/api/auth/login` | Authenticate student or admin (`HttpOnly` signed cookie) |
| `POST` | `/api/auth/demo-student` | Start seeded student preview session |
| `POST` | `/api/auth/demo-admin` | Start seeded admin preview session |
| `POST` | `/api/auth/logout` | Clear session cookie |
| `POST` | `/api/auth/forgot-password` | Request password reset preview link |
| `POST` | `/api/auth/reset-password` | Reset password with validated token |

### Student Portal Endpoints (`role: student`)
| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/student/dashboard` | Personalized KPIs, upcoming events, weekly activity |
| `GET` | `/api/registrations` | Student's registrations (upcoming, waitlisted, completed, cancelled) |
| `GET` | `/api/registrations/:id` | Single registration with Digital Pass QR payload |
| `POST` | `/api/events/:id/register` | Register for an event (atomic capacity + waitlist) |
| `POST` | `/api/registrations/:id/cancel` | Cancel registration & promote next waitlisted student |
| `GET/POST` | `/api/saved-events`, `/api/saved-events/:eventId` | List or toggle bookmarked events |
| `GET/POST/PATCH/DELETE` | `/api/study-tasks`, `/api/study-tasks/:id` | Full Event Planner CRUD |
| `GET` | `/api/certificates` | Student's earned certificates |
| `GET/PATCH` | `/api/notifications`, `/api/notifications/:id/read`, `/api/notifications/read-all` | Notification feed management |
| `PATCH` | `/api/profile`, `/api/profile/password` | Profile details & password update |

### Administrator Endpoints (`role: admin`)
| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/admin/dashboard` | KPIs, registration trends, category breakdown |
| `GET/POST/PATCH/DELETE` | `/api/admin/events`, `/api/admin/events/:id` | Full event CRUD & status management |
| `GET/PATCH` | `/api/admin/students`, `/api/admin/students/:id` | Student directory & active status toggle |
| `GET` | `/api/admin/registrations` | Event-wise registration rosters |
| `POST` | `/api/admin/attendance/scan` | Validate QR payload or registration code & log attendance |
| `GET` | `/api/admin/attendance` | Attendance records & summary |
| `GET/POST` | `/api/admin/certificates`, `/api/admin/certificates/issue`, `/api/admin/certificates/:id/revoke` | Eligibility list, issuance, revocation |
| `GET/POST` | `/api/admin/announcements` | Create and target campus announcements |
| `GET` | `/api/admin/reports` | Department participation & attendance analytics |
| `GET` | `/api/admin/audit-logs` | Administrative action log |

## 4. Requirements Traceability Matrix (RTM)
| Req ID | Requirement | UI Route(s) | API Endpoint(s) |
| --- | --- | --- | --- |
| FR1 | Public Discovery & Verification | `/`, `/events`, `/events/:id`, `/calendar`, `/verify/:code` | `/api/events`, `/api/statistics`, `/api/certificates/verify/:code` |
| FR2 | Auth & RBAC | `/login`, `/login/student`, `/login/admin`, `/register` | `/api/auth/*` |
| FR3 | Event Lifecycle | `/admin/events`, `/admin/events/new`, `/admin/events/:id/edit` | `/api/admin/events*` |
| FR4 | Registration & Waitlist | `/events/:id`, `/student/registrations` | `/api/events/:id/register`, `/api/registrations/:id/cancel` |
| FR5 | Digital Pass & QR Attendance | `/student/registrations/:id/pass`, `/admin/attendance` | `/api/registrations/:id`, `/api/admin/attendance/scan` |
| FR6 | Certificates | `/student/certificates`, `/admin/certificates`, `/verify/:code` | `/api/certificates`, `/api/admin/certificates/*` |
| FR7 | Event Planner & Notifications | `/student/planner`, `/student/saved`, `/student/notifications` | `/api/study-tasks*`, `/api/saved-events*`, `/api/notifications*` |
| FR8 | Analytics & Governance | `/admin`, `/admin/reports`, `/admin/audit-logs`, `/admin/announcements` | `/api/admin/dashboard`, `/api/admin/reports`, `/api/admin/audit-logs` |
