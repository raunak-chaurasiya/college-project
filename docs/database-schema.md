# CodeArena — Database Architecture & Security Documentation

This document describes the Supabase PostgreSQL schema defined in:
- `supabase/migrations/202612080001_initial.sql` (initial baseline)
- `supabase/migrations/202612080002_phase2_schema.sql` (Phase 2 normalized schema, RLS policies, and server-side timer RPC)
- `supabase/seed.sql` (demo contest, tracks, questions, and sample/hidden test cases)

TypeScript definitions for every table, view, and RPC function live in `src/types/database.ts`.

---

## 1. Entity Relationship Overview

```text
auth.users (Supabase Auth)
   │ 1:1 (trigger: handle_new_user)
   ▼
profiles (role: 'student' | 'admin')
   │
   │ 1:N
   ▼
contest_participants ◄── composite FK (contest_id, track_id) ── tracks (name: 'beginner' | 'advanced')
   │                                                                ▲
   │                                                                │ N:1
   │                                                             contests
   │
   │ 1:N                                                            │ 1:N (via tracks)
   ▼                                                                ▼
submissions ──────────────────────────────────────────────────► questions
                                                                    │ 1:N
                                                                    ▼
                                                                test_cases (is_sample: true | false)
```

---

## 2. Tables & Constraints

### `public.profiles`
Linked 1:1 to `auth.users(id)` (`ON DELETE CASCADE`). Passwords are never stored in `profiles`—authentication is handled solely by Supabase Auth.
- **Columns:** `id` (PK), `full_name`, `student_number` (unique when present), `email` (case-insensitive unique index), `program`, `academic_year`, `division`, `role` (`'student' | 'admin'`, default `'student'`), `created_at`, `updated_at`.
- **Automatic creation:** `handle_new_user()` trigger inserts a `profiles` row on `auth.users` signup with `role` forced to `'student'`.

### `public.contests`
- **Columns:** `id` (PK), `title`, `slug` (unique), `description`, `start_at`, `end_at`, `duration_minutes` (default `60`, check `15..180`), `status` (`'draft' | 'scheduled' | 'live' | 'ended'`), `created_by` (FK -> `profiles.id`), `created_at`, `updated_at`.
- **Constraint:** `end_at IS NULL OR start_at IS NULL OR end_at > start_at`.

### `public.tracks`
Contest-scoped tracks (`'beginner'` or `'advanced'`).
- **Columns:** `id` (PK), `contest_id` (FK -> `contests.id` `ON DELETE CASCADE`), `name` (`'beginner' | 'advanced'`), `title`, `description`, `created_at`.
- **Constraints:** `UNIQUE (contest_id, name)` and `UNIQUE (contest_id, id)` (used by the composite FK on `contest_participants` to guarantee a participant's `track_id` belongs to the same `contest_id`).

### `public.contest_participants`
Represents a student's enrollment and timed attempt in a contest.
- **Columns:** `id` (PK), `contest_id`, `track_id`, `student_id` (FK -> `profiles.id`), `registered_at`, `started_at`, `expires_at`, `submission_status` (`'not_started' | 'in_progress' | 'submitted' | 'expired'`).
- **Constraints:**
  - `UNIQUE (contest_id, student_id)`: enforces **one track per contest per student**.
  - `FOREIGN KEY (contest_id, track_id) REFERENCES tracks(contest_id, id)`: prevents cross-contest track spoofing.
  - `CHECK` ensuring `started_at` and `expires_at` are either both `NULL` or `expires_at > started_at`.

### `public.questions`
- **Columns:** `id` (PK), `track_id` (FK -> `tracks.id` `ON DELETE CASCADE`), `title`, `statement`, `constraints`, `input_format`, `output_format`, `difficulty` (`'easy' | 'medium' | 'hard'`), `marks` (`1..500`), `execution_time_limit` (ms, default `2000`), `memory_limit` (KB, default `256000`), `display_order` (`>= 1`), `created_by`, `created_at`.
- **Constraint:** `UNIQUE (track_id, display_order)`.

### `public.test_cases`
- **Columns:** `id` (PK), `question_id` (FK -> `questions.id` `ON DELETE CASCADE`), `input_data`, `expected_output`, `is_sample` (boolean, default `false`), `points` (integer, default `1`), `display_order`.
- **Constraint:** `UNIQUE (question_id, display_order)`.

### `public.submissions`
- **Columns:** `id` (PK), `participant_id` (FK -> `contest_participants.id` `ON DELETE CASCADE`), `question_id` (FK -> `questions.id` `ON DELETE CASCADE`), `language` (`'C' | 'C++' | 'Python' | 'Java'`), `source_code` (`1..50000` chars), `status` (`queued`, `processing`, `accepted`, `partial`, `wrong_answer`, `compile_error`, `runtime_error`, `time_limit_exceeded`, `evaluation_error`), `score`, `max_score`, `passed_test_cases`, `total_test_cases`, `execution_time`, `memory_used`, `error_summary`, `created_at`, `evaluated_at`.

---

## 3. Row Level Security (RLS) & Privileges

RLS is enabled on all seven tables (`profiles`, `contests`, `tracks`, `contest_participants`, `questions`, `test_cases`, `submissions`).

- **Hidden Test Case Isolation:** The `test_cases` select policy permits students to read rows **only when `is_sample = true`** and the student has an active, non-expired started attempt in that question's track. Hidden test cases (`is_sample = false`) are readable only by `admin` users and the server/worker `service_role` client.
- **Privilege Escalation Prevention:** `UPDATE` and `DELETE` on `profiles` are revoked from `authenticated`, and `INSERT` requires `role = 'student'`. Students cannot promote themselves to `'admin'`, change scores, or modify `started_at` / `expires_at` directly via Supabase client APIs.
- **Attempt & Question Gating:** Students only see `questions` belonging to their joined `track_id` while `started_at IS NOT NULL`, `expires_at > now()`, and the contest is `'live'`.
- **Service-Role Only View:** `public.leaderboard_scores` is revoked from `anon` and `authenticated` and granted only to `service_role`, so leaderboard routes control track visibility and ranking safely on the server.
- **Key Hygiene:** `SUPABASE_SECRET_KEY` is read exclusively in `src/lib/supabase/admin.ts` (server/worker only) and must never be prefixed with `NEXT_PUBLIC_`.

---

## 4. Server-Side 60-Minute Timer Design

1. When a student registers for a track (`contest_participants`), `started_at` and `expires_at` remain `NULL` and `submission_status = 'not_started'`.
2. On the student's first valid **Start** action, the server invokes `public.start_contest_attempt(p_contest_id, p_student_id)` (wrapped in `startContestAttemptServer` in `src/lib/timer.ts`).
3. Inside PostgreSQL:
   - The `contest_participants` row is locked with `SELECT ... FOR UPDATE` to prevent double-start races across multiple tabs.
   - `v_now := clock_timestamp()` reads the authoritative database server clock (never trusting browser time).
   - If `started_at` is already populated, the function returns the original `started_at` and `expires_at` idempotently.
   - Otherwise, `expires_at` is computed as `LEAST(v_now + make_interval(mins => duration_minutes), contest.end_at)` (clamped if the global contest ends earlier) and `submission_status` transitions to `'in_progress'`.
4. Every subsequent submission checks `validateActiveAttempt()` on the server against `participant.expires_at` and `contest.end_at` before queuing work.
