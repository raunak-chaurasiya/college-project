# CodeArena — Production Deployment, Database Migration & Competition-Day Runbook

This guide covers environment configuration, database migrations, production deployment for **200–500 participants**, backups, and event-day administration for **CodeArena (ITronix 2026)**.

---

## 1. Required Environment Variables

Create `.env.local` locally or configure these variables on both your **Next.js web host** and **Evaluation Worker host**:

| Variable | Scope | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Web + Worker | Supabase project URL (`https://<project-ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Web + Worker | Supabase publishable/anon key (safe for browser). |
| `SUPABASE_SECRET_KEY` | **Server/Worker ONLY** | Supabase secret/service-role key. **Never prefix with `NEXT_PUBLIC_` or expose to client code.** |
| `REDIS_URL` | **Server/Worker ONLY** | Managed Redis connection URI (e.g. `rediss://...`). Required for BullMQ queue, rate limiting, and leaderboard caching. |
| `WORKER_CONCURRENCY` | **Worker ONLY** | Parallel BullMQ jobs per worker process (recommended start: `8`, max `16`). |
| `JUDGE0_BASE_URL` | **Worker ONLY** | Judge0 CE API base URL. Use a dedicated hosted/self-hosted capacity-tested instance for 200–500 students. |
| `JUDGE0_API_KEY` | **Worker ONLY** | Optional authentication token for secured Judge0 instances. |
| `JUDGE0_API_KEY_HEADER` | **Worker ONLY** | Optional auth header name (defaults to `X-Auth-Token`). |
| `JUDGE0_RAPIDAPI_KEY` | **Worker ONLY** | Optional RapidAPI key if using RapidAPI-hosted Judge0. |
| `JUDGE0_RAPIDAPI_HOST` | **Worker ONLY** | Optional RapidAPI host header. |
| `JUDGE0_LANGUAGE_IDS` | **Worker ONLY** | Optional JSON map overriding compiler IDs, e.g. `{"C":50,"C++":54,"Python":71,"Java":62}`. |
| `NEXT_PUBLIC_APP_URL` | Web | Public origin URL used for Supabase confirmation callbacks (e.g. `https://codearena.college.edu`). |

---

## 2. Database Migration Instructions

Run the SQL migrations **in exact numerical order** in the Supabase SQL Editor (or via Supabase CLI `supabase db push`):

1. `supabase/migrations/202612080001_initial.sql` — initial baseline types and triggers.
2. `supabase/migrations/202612080002_phase2_schema.sql` — normalized schema (`profiles`, `contests`, `tracks`, `contest_participants`, `questions`, `test_cases`, `submissions`), indexes, RLS policies, `leaderboard_scores` view, and `start_contest_attempt()` RPC.
3. `supabase/migrations/202612080003_phase6_evaluation.sql` — adds `memory_limit_exceeded` status and updates `leaderboard_scores`.
4. `supabase/migrations/202612080004_phase7_admin.sql` — adds `registration_open` on `contests` and `admin_audit_logs` table.
5. `supabase/migrations/202612080005_phase8_results.sql` — adds `results_frozen`, `results_frozen_at`, `results_frozen_by`, `is_common_final_round`, `contest_results` snapshot table, and tie-breaker view.
6. *(Optional demo data)* `supabase/seed.sql` — inserts the `ITronix 2026 College Coding Challenge` demo contest with Beginner and Advanced tracks and 4 sample problems.

### Promote Faculty Administrator(s)
Register the faculty account through `/register`, then run in Supabase SQL Editor:
```sql
update public.profiles
set role = 'admin'
where email = 'faculty-coordinator@college.edu';
```

---

## 3. Production Deployment Instructions (200–500 Participants)

Deploy as **five coordinated components** (never run `worker/worker.ts` inside serverless Next.js):

1. **Supabase Hosted Project:**
   - Enable email/password auth. Configure **Site URL** (`https://your-domain`) and **Redirect URLs** (`https://your-domain/auth/callback`).
   - Decide whether email confirmation is required on event day (if college lab emails have spam delays, test delivery before the event).
2. **Managed Redis:**
   - Dedicated Redis instance with persistence (`AOF`) and `maxmemory-policy noeviction` (critical for BullMQ queues so jobs are never evicted under memory pressure!).
3. **Dedicated Judge0 CE Instance:**
   - Self-hosted Docker Judge0 cluster (with `ENABLE_NETWORK=false` / Isolate sandboxing) or paid Judge0 tier sized for burst traffic.
   - Verify compiler IDs at `GET {JUDGE0_BASE_URL}/languages` for `C`, `C++`, `Python 3`, and `Java`, and pin them in `JUDGE0_LANGUAGE_IDS`.
4. **Next.js Web Server (`npm run build && npm run start`):**
   - Deploy on a Node-compatible host (Vercel or Node container/VM).
   - Verify `GET /api/health` returns HTTP `200` (`status: "ready"`).
5. **Always-On Background Worker (`npm run worker`):**
   - Run `tsx worker/worker.ts` under a process supervisor (`systemd`, `pm2`, Docker `restart: unless-stopped`, or Railway/Render background service).
   - Keep `WORKER_CONCURRENCY=8` initially and never exceed Judge0's parallel worker capacity.

---

## 4. Backup & Recovery Recommendations

- **Pre-Event Snapshot:** Take a full Supabase database backup (`pg_dump` or Supabase dashboard manual snapshot) 1 hour before registrations close and again before the contest window opens.
- **Point-in-Time Recovery (PITR):** Enable Supabase PITR if running on a paid plan for sub-minute rollback capability.
- **Redis Queue Recovery:** Because submission rows are persisted in PostgreSQL (`status = 'queued'`) *before* BullMQ enqueueing, any un-evaluated `queued`/`processing` rows after a Redis/worker restart can be inspected in `/admin` → **Submissions** and safely re-queued if needed.
- **Result Exports:** Immediately after freezing results in `/admin` → **Results & Export**, download both the **Final Results CSV** and per-track **Question Matrix CSV** files and store offline backups.

---

## 5. Competition-Day Admin Checklist

- [ ] Verify `/api/health` returns `200 OK` (`supabaseConfigured: true`, `redis: "ok"`, `judge0Configured: true`).
- [ ] Confirm `npm run worker` is running and connected to Redis.
- [ ] Test 1 sample submission in **each** language (`C`, `C++`, `Python`, `Java`) using a test student account to verify Judge0 compiler IDs and latency.
- [ ] Confirm a non-admin student account **cannot** open `/admin`, `/api/admin/*`, or query hidden `test_cases` (`is_sample = false`).
- [ ] Verify contest `start_at`, `end_at`, `duration_minutes = 60`, `status = 'live'`, and `registration_open = true`.
- [ ] Close registrations (`registration_open = false` in `/admin` → **Overview**) once the allowed entry window ends.
- [ ] Monitor `/admin` → **Submissions** for any `evaluation_error` spikes during the 60-minute window.
- [ ] After `end_at` passes, review standings in `/admin` → **Results & Export**, click **Freeze Final Results**, and export official CSVs.
