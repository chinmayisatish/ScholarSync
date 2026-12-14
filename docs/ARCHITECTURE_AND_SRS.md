# ScholarSync — Architecture & Software Requirements Specification (SRS)

**Tagline:** *Learn. Connect. Participate. Grow.*

## 1. Abstract
ScholarSync is a full-stack Student Event Management System engineered for colleges and campus organizations to unify event discovery, student registration, capacity-aware waitlisting, QR-based attendance verification, personal event planning, and verifiable certificate issuance within a single platform.

## 2. Problem Statement & Objectives
Traditional campus event workflows rely on disconnected forms, manual spreadsheets, chat broadcasts, and paper attendance sheets, creating duplicate sign-ups, untracked seat limits, delayed certificates, and no public verification mechanism.

**Core Objectives:**
1. Provide a central, searchable, categorized catalogue of student events (workshops, hackathons, seminars, cultural & club events, coding challenges, and career fairs).
2. Enforce atomic seat capacity limits with automatic waitlist enqueueing and promotion upon cancellation.
3. Equip organizers with QR-code pass scanning (camera + manual registration ID fallback) for tamper-resistant attendance tracking.
4. Generate formal completion certificates with unique verification codes and public QR verification.
5. Support students with a dedicated Event Planner, Event Calendar (Month/Week/Day + `.ics` export), Saved Events, and Notifications.
6. Maintain complete role-based access control (RBAC) and administrative audit logging.

## 3. Existing vs. Proposed System
| Dimension | Existing Manual Workflow | ScholarSync Proposed System |
| --- | --- | --- |
| Discovery | Scattered posters and messaging groups | Unified Explore Events portal with filters, search, and calendar |
| Registration | Manual forms without capacity locks | Atomic capacity enforcement + automatic waitlist promotion |
| Attendance | Paper sign-in sheets | Signed QR Digital Pass + camera/manual scanner |
| Certificates | Manually edited PDFs, no verification | Formal PDF certificates + public `/verify/:code` endpoint |
| Governance | No audit trail | RBAC-enforced Admin Portal with timestamped audit logs |

## 4. Feasibility Analysis
- **Technical:** Built with React 19, TypeScript, Tailwind CSS v4, Express REST API, Zod input validation, HMAC-signed `HttpOnly` session cookies, salted `scrypt` password hashing, `jsQR` camera decoding, `qrcode` generation, and `jsPDF` exports.
- **Operational:** Clear separation between Student Portal and Admin Portal minimizes training effort; responsive layouts support desktop, tablet, and mobile devices.
- **Economic:** Open-source stack with zero mandatory third-party license fees in preview mode; portable to managed PostgreSQL/Supabase/Railway for institutional deployment.

## 5. Functional Requirements
- **FR1 — Public Portal:** Landing page, event catalogue with filters, event details, campus calendar, FAQ/About/Contact/Legal pages, and public certificate verification.
- **FR2 — Authentication & RBAC:** Student registration, portal login (Student & Admin), forgot/reset password flow, email verification preview, logout, and server-side role guards.
- **FR3 — Event Lifecycle:** Admin creation, editing, draft/published/cancelled/completed/archived states, eligibility rules, agenda, and speakers.
- **FR4 — Registration & Waitlist:** Duplicate prevention, deadline checks, automatic waitlist placement when capacity is reached, and FIFO waitlist promotion on cancellation.
- **FR5 — Digital Pass & Attendance:** Unique `SS-2026-XXXXXX` registration ID and QR payload, camera scanner with manual fallback, duplicate scan rejection, and real-time attendance metrics.
- **FR6 — Certificates:** Eligibility gated on attendance, batch/individual issuance, revocation with audit log, formal PDF download, and public verification.
- **FR7 — Student Productivity:** Event planner prep tasks (priorities, deadlines, completion progress), bookmarks, notifications, profile, and theme/notification preferences.
- **FR8 — Analytics & Governance:** Admin dashboard KPIs, registration trend and category breakdown charts, department/participation reports (CSV & PDF), targeted announcements, and audit logs.

## 6. Non-Functional Requirements
- **Security:** Salted `scrypt` password hashes, HMAC-SHA256 signed `HttpOnly; SameSite=Lax` cookies, strict Zod validation, server-side RBAC, private meeting link gating.
- **Accessibility & Responsiveness:** High-contrast burgundy/ivory/charcoal palette with coordinated dark mode, keyboard-friendly dialogs, focus states, reduced-motion support, and mobile navigation drawers.
- **Performance:** Vite production bundling, lazy state updates, compact REST payloads, and local preview persistence with zero external network latency.
- **Brand Compliance:** Strictly limited to Burgundy (`#6B0F1A`), Dusty Rose (`#D17B8F`), Ivory (`#F8EFE6`), Charcoal (`#3E1F1F`), and Champagne (`#E7C9A9`) with coordinated tonal variants.

## 7. Hardware & Software Requirements
- **Client:** Any modern evergreen browser (Chrome, Edge, Firefox, Safari); optional webcam/mobile camera for QR scanning.
- **Server:** Node.js 20+, 512 MB+ RAM (preview mode), disk write access for `data/store.json`.
- **Target Production:** Managed PostgreSQL 15+, HTTPS reverse proxy, SMTP provider for transactional emails.

## 8. Agile Sprint Roadmap
1. **Sprint 1:** Design system tokens, brand identity, assets, and Express data store.
2. **Sprint 2:** Public landing page, Explore Events, Event Details, Calendar, and Verification pages.
3. **Sprint 3:** Authentication, RBAC guards, Student Dashboard, Registrations, Digital Pass, and Event Planner.
4. **Sprint 4:** Admin Dashboard, Event CRUD, QR Attendance Scanner, Certificates, Announcements, Reports, Audit Logs.
5. **Sprint 5:** Documentation, build verification, security audit, and deployment packaging.

---

## 9. System Diagrams (Mermaid)

### 9.1 High-Level Architecture
```mermaid
flowchart LR
  U[Student / Admin / Public Browser] -->|HTTPS + HttpOnly Cookie| API[Express REST API server.ts]
  U --> SPA[React 19 + Vite SPA]
  SPA -->|JSON /api/*| API
  API --> AUTH[HMAC Cookie & scrypt Auth]
  API --> ZOD[Zod Validation & RBAC]
  ZOD --> STORE[(Local Preview Store: data/store.json)]
  ZOD -.->|Production Target| PG[(PostgreSQL / Supabase)]
```

### 9.2 Use Case Diagram
```mermaid
flowchart TB
  Public((Public Visitor))
  Student((Student))
  Admin((Administrator))

  subgraph ScholarSync[ScholarSync System]
    UC1[Browse & Filter Events]
    UC2[Verify Certificate]
    UC3[Register / Cancel Event]
    UC4[View Digital QR Pass]
    UC5[Manage Event Planner]
    UC6[Download Certificates]
    UC7[Create & Manage Events]
    UC8[Scan QR Attendance]
    UC9[Issue / Revoke Certificates]
    UC10[Reports & Audit Logs]
  end

  Public --> UC1
  Public --> UC2
  Student --> UC1
  Student --> UC3
  Student --> UC4
  Student --> UC5
  Student --> UC6
  Admin --> UC7
  Admin --> UC8
  Admin --> UC9
  Admin --> UC10
```

### 9.3 Class / Domain Diagram
```mermaid
classDiagram
  class User {
    +string id
    +string role
    +string fullName
    +string email
    +string passwordHash
    +string usn
    +string department
    +number semester
    +boolean active
  }
  class AcademicEvent {
    +string id
    +string title
    +string categoryId
    +string department
    +string mode
    +number capacity
    +string status
  }
  class Registration {
    +string id
    +string registrationCode
    +string eventId
    +string userId
    +string status
    +string qrToken
  }
  class AttendanceRecord {
    +string id
    +string registrationId
    +string eventId
    +string markedBy
    +string method
    +string markedAt
  }
  class Certificate {
    +string id
    +string verificationCode
    +string eventId
    +string userId
    +string status
    +string issuedAt
  }
  class StudyTask {
    +string id
    +string userId
    +string title
    +string priority
    +boolean completed
  }

  User "1" --> "*" Registration : submits
  AcademicEvent "1" --> "*" Registration : receives
  Registration "1" --> "0..1" AttendanceRecord : verifiedBy
  AcademicEvent "1" --> "*" Certificate : awards
  User "1" --> "*" Certificate : earns
  User "1" --> "*" StudyTask : owns
```

### 9.4 Sequence Diagram — Registration & QR Attendance
```mermaid
sequenceDiagram
  actor S as Student
  actor A as Admin
  participant UI as React SPA
  participant API as Express API
  participant DB as Data Store

  S->>UI: Click Register Now
  UI->>API: POST /api/events/:id/register
  API->>DB: Check capacity & duplicate registration
  alt Seat available
    DB-->>API: status = confirmed, qrToken issued
    API-->>UI: 201 Created (Digital Pass ready)
  else Event full
    DB-->>API: status = waitlisted
    API-->>UI: 201 Created (Waitlisted)
  end

  A->>UI: Scan Student QR Pass
  UI->>API: POST /api/admin/attendance/scan
  API->>DB: Validate code, token, duplicate check
  DB-->>API: Attendance recorded
  API-->>UI: 200 OK (Verified attendee details)
```

### 9.5 Activity Diagram — Certificate Issuance & Verification
```mermaid
flowchart TD
  Start([Event Completed]) --> Check{Attendance Verified?}
  Check -- No --> Skip[Not Eligible]
  Check -- Yes --> Issue[Admin Issues Certificate]
  Issue --> Code[Generate Unique Verification Code]
  Code --> Notify[Notify Student]
  Notify --> Download[Student Downloads PDF with QR]
  Download --> Verify[Public Visits /verify/:code]
  Verify --> Status{Status Active?}
  Status -- Valid --> ShowValid[Display Verified Credential]
  Status -- Revoked --> ShowRevoked[Display Revoked Warning]
```

### 9.6 Entity-Relationship (ER) Diagram
```mermaid
erDiagram
  USERS ||--o{ REGISTRATIONS : places
  USERS ||--o{ STUDY_TASKS : creates
  USERS ||--o{ SAVED_EVENTS : bookmarks
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ CERTIFICATES : holds
  CATEGORIES ||--o{ EVENTS : classifies
  EVENTS ||--o{ REGISTRATIONS : contains
  EVENTS ||--o{ ATTENDANCE : logs
  EVENTS ||--o{ CERTIFICATES : grants
  REGISTRATIONS ||--o| ATTENDANCE : confirms
```

### 9.7 Data Flow Diagram — Level 0 (Context)
```mermaid
flowchart LR
  S[Student] -->|Credentials, Registrations, Tasks| SYS((ScholarSync Platform))
  SYS -->|Passes, Certificates, Reminders| S
  A[Administrator] -->|Events, Scans, Announcements| SYS
  SYS -->|Analytics, Reports, Audit Logs| A
  P[Public Verifier] -->|Verification Code| SYS
  SYS -->|Credential Status| P
```

### 9.8 Data Flow Diagram — Level 1
```mermaid
flowchart TB
  S[Student] --> P1[1.0 Auth & Profile]
  A[Admin] --> P1
  P1 <--> D1[(Users)]

  A --> P2[2.0 Event Management]
  P2 <--> D2[(Events & Categories)]
  P2 --> S

  S --> P3[3.0 Registration & Waitlist]
  P3 <--> D3[(Registrations)]
  P3 <--> D2

  A --> P4[4.0 QR Attendance]
  P4 <--> D3
  P4 <--> D4[(Attendance)]

  A --> P5[5.0 Certificate Engine]
  P5 <--> D4
  P5 <--> D5[(Certificates)]
  PV[Public Verifier] --> P5
  P5 --> PV
```
