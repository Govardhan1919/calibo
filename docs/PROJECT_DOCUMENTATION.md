# Calibo AI Academy – Training & Academy Management System

## 1. Requirement analysis

One responsive web application for three roles.

| Role | Can do |
| --- | --- |
| Admin | Manage students and trainers (add, view, update, delete), create batches and assign trainer and students, view attendance reports (overall and batch-wise), monitor planned vs completed sessions, manage stock, approve or reject leave, view all feedback, post announcements, download reports. |
| Trainer | See assigned batches and their students, mark daily attendance, view reports, plan sessions and mark them completed, assign coding problems and review submissions, apply for leave, view student feedback, give feedback about students. |
| Student | See profile, batch and trainer, attendance and percentage, sessions, announcements; submit feedback about trainer and sessions; apply for leave; use the coding platform. |

Rules enforced in the database, not only on screen:
- A student cannot create or change attendance.
- A trainer reads and writes only the data of batches assigned to them.
- An admin has access to every module.
- Stock cannot be issued beyond the available quantity.
- A saved coding submission cannot be edited, only reviewed.

## 2. Use cases

```text
Admin   ── manage students/trainers ── manage batches ── view attendance reports
        ── monitor sessions ── manage stock ── decide leave ── view feedback ── announcements
Trainer ── view batches/students ── mark attendance ── plan/complete sessions
        ── assign problems ── review submissions ── apply leave ── give/view feedback
Student ── view dashboard/profile/batch ── view attendance ── view sessions
        ── write/run/submit code ── apply leave ── give feedback ── read announcements
```

## 3. ER diagram

```mermaid
erDiagram
  profiles ||--|| user_roles : has
  profiles ||--o{ batches : trains
  batches ||--o{ batch_students : contains
  profiles ||--o| batch_students : "is in"
  batches ||--o{ attendance : records
  profiles ||--o{ attendance : "marked for"
  batches ||--o{ training_sessions : plans
  batches ||--o{ coding_problems : assigns
  coding_problems ||--o{ code_submissions : receives
  profiles ||--o{ code_submissions : writes
  profiles ||--o{ feedback : authors
  training_sessions ||--o{ feedback : about
  profiles ||--o{ leave_requests : applies
  stock_items ||--o{ stock_transactions : moves
```

## 4. Database design (PostgreSQL)

| Table | Key fields |
| --- | --- |
| profiles | id, full_name, email, phone |
| user_roles | user_id (unique), role: admin / trainer / student |
| batches | name, description, trainer_id, start_date, end_date |
| batch_students | student_id (one batch per student), batch_id |
| attendance | batch_id, student_id, date, status: present / absent / leave (unique per student and date) |
| training_sessions | batch_id, topic, description, session_date, start_time, status: planned / completed |
| stock_items | name, category, quantity, low_stock_threshold |
| stock_transactions | item_id, txn_type: received / issued, quantity, party, note |
| coding_problems | batch_id, title, description, due_date |
| code_submissions | problem_id, student_id, language, code, stdin, output, status, score, review_comment |
| feedback | author_id, kind: trainer / session / student, target_user_id, session_id, rating 1–5, comment |
| leave_requests | user_id, from_date, to_date, reason, status: pending / approved / rejected, admin_note |
| announcements | title, body |

Every table has row-level security. Migrations are in `drizzle/migrations/`.

## 5. Architecture

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TanStack Start/Router, Tailwind CSS |
| Backend | Server functions (account management, code runner) + PostgreSQL data API with row-level security |
| Database | PostgreSQL (Lovable Cloud) |
| Authentication | Email and password, JWT sessions, role-based authorization |
| Code execution | Wandbox compile sandbox (Python, JavaScript, Java, C, C++) |

Attendance percentage = present days ÷ days marked (Absent and Leave both count against it).

## 6. Testing

Automated unit test: `src/test/attendance.test.ts` (attendance percentage rule). Run `bunx vitest run`.

End-to-end checks run in a browser against the live app:

| # | Scenario | Result |
| --- | --- | --- |
| 1 | First-run admin setup; weak password rejected | Pass |
| 2 | Admin adds trainer and students; duplicate email rejected | Pass |
| 3 | Admin creates a batch (end date before start rejected), assigns trainer and students | Pass |
| 4 | Stock received and issued; issuing more than available is blocked; report downloads | Pass |
| 5 | Trainer cannot open admin pages; marks attendance; daily and monthly report figures | Pass |
| 6 | Trainer plans sessions, marks one completed; planned vs completed updates | Pass |
| 7 | Trainer assigns a coding problem (empty title rejected) | Pass |
| 8 | Student dashboard figures; no attendance marking controls | Pass |
| 9 | Student runs Python with input, sees a C compilation error, runs Java, saves a submission | Pass |
| 10 | Student feedback (rating required) about trainer and session; leave request | Pass |
| 11 | Trainer reviews submission (score outside 0–100 rejected), sees and gives feedback | Pass |
| 12 | Admin approves and rejects leave; sees all feedback; student sees the decision and score | Pass |
| 13 | Direct data API calls as a student: insert/update attendance, approve own leave, grant self a role, read stock | All refused |
| 14 | Phone-size layout (390 px) has no sideways scrolling | Pass |
