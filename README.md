# CodeArena — College Coding Competition Platform

A Next.js + Supabase + Judge0 starter for the college coding competition. It is configured for:

- **Competition format:** two tracks — Beginner and Advanced
- **Contest duration:** 60 minutes per participant, enforced by server timestamps
- **Languages:** C, C++, Python and Java
- **Expected participation:** 200–500 students
- **Roles:** student and administrator
- **Evaluation:** submissions are queued in Redis/BullMQ and evaluated by a separate worker using Judge0

> This is a working MVP scaffold, not a production certification. Before a live event, complete the deployment checklist and run a load/security test with representative accounts.

## 1. Architecture

```text
Browser (student/admin)
       |
       v
Next.js 16 App Router (UI + authenticated API routes)
       |                    \
       |                     \-- Supabase Auth (cookie sessions)
       |                         PostgreSQL + Row Level Security
       |
       +-- submission row --> Redis / BullMQ queue
                                  |
                                  v
                         Node evaluation worker
                                  |
                                  v
                         Judge0 sandbox API
                                  |
                                  v
                       result + score in PostgreSQL
                                  |
                                  v
                         leaderboard endpoint
```

**Why use a worker?** Do not run arbitrary student code in your Next.js web process. Queue work separately so web requests can respond quickly and evaluation concurrency can be tuned. Judge0 runs programs in a sandbox with CPU, wall-time and memory constraints. The worker uses hidden test cases from the server-side database; the browser never receives them.

## 2. Prerequisites

Install:

1. Node.js 20.9 or newer (Node 22 LTS is a good choice).
2. npm.
3. A Supabase project.
4. Redis (local Docker or a managed Redis service).
5. A Judge0 CE endpoint. For a 200–500 person event, arrange adequate hosted capacity or self-host Judge0 and test it. Do not assume a public/free endpoint can handle a burst of hundreds of submissions.

## 3. Install locally

```bash
# 1. Open this folder in VS Code / terminal
cd college-coding-platform

# 2. Install packages
npm install

# 3. Copy environment template
cp .env.example .env.local
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env.local
```

Fill in `.env.local`:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (**server only; never expose this key in browser code**). The code also accepts the legacy `SUPABASE_SERVICE_ROLE_KEY` as a fallback.
- `REDIS_URL`
- `JUDGE0_BASE_URL`
- Optional Judge0 token / RapidAPI headers / language ID overrides

Never commit `.env.local` to Git or paste the service-role key into a public repository.

## 4. Create and configure Supabase

1. Create a project at [Supabase](https://supabase.com/).
2. Open **SQL Editor**.
3. Run `supabase/migrations/202612080001_initial.sql` in full.
4. Run `supabase/seed.sql` to insert a demo contest with one beginner and one advanced question.
5. Open **Authentication → URL Configuration** and set your local Site URL to `http://localhost:3000`.
6. Add `http://localhost:3000/auth/callback` to the allowed redirect URLs if you enable email confirmation / OAuth.
7. For an internal college test, decide whether email confirmations should be enabled. If enabled, a student confirms email before logging in. Do not disable confirmation on a publicly accessible system without a deliberate college policy.

### Promote the first faculty administrator

Register your own account through `/register`. Then run this SQL with the exact student number you entered:

```sql
update public.profiles
set role = 'admin'
where student_number = 'YOUR_COLLEGE_ROLL_OR_PRN';
```

Only trusted faculty should have the `admin` role. Students must remain `participant`.

To set a shared registration/event window, the faculty administrator can set `starts_at` and `ends_at` on a contest (UTC ISO timestamps) and keep `status = 'live'`. Participant timers still end at the earlier of their own 60-minute limit and the event window because submissions are blocked once the event closes. Example:

```sql
update public.contests
set starts_at = '2026-12-12T04:30:00Z', ends_at = '2026-12-12T06:30:00Z'
where slug = 'itronix-coding-challenge';
```

## 5. Start Redis

For local development with Docker:

```bash
docker run --name codearena-redis -p 6379:6379 -d redis:7-alpine
```

Set `REDIS_URL=redis://localhost:6379` in `.env.local`.

## 6. Configure Judge0 languages

The worker discovers active compiler IDs from `GET {JUDGE0_BASE_URL}/languages`, then chooses the newest matching C, C++, Python 3 and Java entry. Language IDs vary by Judge0 build/version, so verify the active language list for the endpoint you use.

Optional override example (only use IDs returned by your own endpoint):

```env
JUDGE0_LANGUAGE_IDS={"C":50,"C++":54,"Python":71,"Java":62}
```

If using a secured Judge0 instance, set `JUDGE0_API_KEY`. The default header is `X-Auth-Token`; set `JUDGE0_API_KEY_HEADER` if your host expects a different header. For RapidAPI, also set `JUDGE0_RAPIDAPI_KEY` and `JUDGE0_RAPIDAPI_HOST`.

## 7. Run the application and worker

Open **two terminals** in the project folder.

Terminal A — web app:

```bash
npm run dev
```

Terminal B — evaluation worker:

```bash
npm run worker
```

Open [http://localhost:3000](http://localhost:3000).

Registration: `/register`  
Student dashboard: `/dashboard`  
Administrator: `/admin` (only after promoting an account)

The demo contest is seeded as `ITronix College Coding Challenge`. A student can join Beginner or Advanced, then press **Start competition** to begin their individual 60-minute timer.

## 8. Student journey

1. Student registers with full name, roll number/PRN, course, year, division and email.
2. A database trigger creates a `profiles` row from the signup metadata.
3. Student opens the published contest and chooses one track.
4. Student presses **Start competition**. The server writes `started_at` and `ends_at` to PostgreSQL.
5. Student opens questions and writes code in Monaco Editor.
6. Student selects C, C++, Python or Java and submits.
7. The API checks authentication, track membership and server time, saves the source and queues the submission.
8. The worker fetches hidden test cases, sends each test to Judge0, calculates the score and updates the submission.
9. The leaderboard uses each student's best score per question.

## 9. Scoring and ranking

Each hidden test case has a `points` weight. A question score is calculated as:

`question score = round(question max points × points passed / total hidden-test points)`

Leaderboards are kept separate by selected track so Beginner and Advanced scores are not compared directly. Within each track the order is:

1. Total score (highest first)
2. Number of completely solved questions (highest first)
3. Earliest full-solve time (earliest first)

The current MVP stores best score per question in the leaderboard view. Faculty should publish the final result after reviewing anomalies and closing the contest.

## 10. Add questions from the admin panel

1. Log in with an administrator account.
2. Open `/admin`.
3. Create a contest (the admin form creates it as `live` with a 60-minute duration).
4. In **Add a question**, select the contest and track.
5. Enter the problem statement, input/output details, constraints and marks.
6. Add JSON test cases. Example:

```json
[
  { "input": "10\n20\n", "expected_output": "30\n", "is_sample": true, "points": 0 },
  { "input": "-5\n12\n", "expected_output": "7\n", "is_sample": false, "points": 1 },
  { "input": "0\n0\n", "expected_output": "0\n", "is_sample": false, "points": 1 }
]
```

At least one sample and one hidden test are required. Hidden test cases are only read by the worker's service-role database client. The admin UI currently uses a simple creation flow; for a larger question bank, add editing, reordering, archiving and bulk import screens.

## 11. Production deployment for 200–500 students

Deploy these as separate services:

- **Web:** Next.js on a Node-compatible host (e.g. Vercel or a managed Node service).
- **Database/Auth:** Supabase hosted project.
- **Queue:** managed Redis.
- **Worker:** always-on Node process running `npm run worker` on a worker host/container. Do not run only the website; the queue will otherwise remain unprocessed.
- **Judge0:** dedicated/paid or self-hosted Judge0 capacity, with execution isolated from the app database.

Set the same Supabase, Redis and Judge0 environment variables on the worker host. The worker must have `SUPABASE_SECRET_KEY` (or the legacy service-role key); the browser must never have it.

### Capacity planning

200–500 concurrent participants does not mean every student submits at exactly the same instant, but you should plan for a burst. Start with a worker concurrency of 8, then load-test and tune based on Judge0 capacity and queue latency. Do not raise concurrency beyond the Judge0 capacity. Add monitoring for queue depth, evaluation duration, failures, worker health and Judge0 availability.

## 12. Security and fairness checklist — required before a real event

- [ ] Confirm Supabase RLS policies using separate participant and admin accounts.
- [ ] Confirm hidden test cases cannot be fetched from the browser or REST API.
- [ ] Confirm the service-role key exists only on server/worker hosts.
- [ ] Confirm students cannot edit role, score, submission status, start time or end time.
- [ ] Confirm all API submission times are checked against server-side `ends_at`.
- [ ] Confirm a student cannot submit a question from another track.
- [ ] Confirm Judge0 has network access disabled and CPU/wall/memory limits configured.
- [ ] Confirm source size limit, rate limits and account uniqueness rules.
- [ ] Load-test registration, queueing and Judge0 with 200–500 simulated submissions.
- [ ] Test worker restart/retry and Redis outage behaviour.
- [ ] Back up the database before the competition.
- [ ] Have a written dispute / tie-break policy and a faculty override process.

### Competition-format recommendation

For a fair mixed-college audience, Beginner and Advanced should have separate track winners. Students from Commerce can begin with simple input/output and logic-to-code tasks; Python is the recommended starting language, but all four languages remain available. Course or year should not automatically force a student into a track. If the college also needs one overall champion, run a common final round for the top students from each track with the same language-neutral questions and a published scoring rubric. Do not compare raw scores from different track question sets as if their difficulty were identical.

## 13. Known MVP limitations / next development items

This scaffold includes authentication, profile creation, track enrolment, 60-minute server timer, question display, code submission queue, Judge0 worker, score aggregation, leaderboard polling and basic contest/question admin creation.

Before a public production launch, add:

- Faculty-approved final-result freeze and printable certificates.
- Registration close date, event-wide start window and scheduled contest activation UI.
- Stronger per-user and per-IP rate limiting (e.g. Upstash Redis / gateway rules).
- Audit log for admin changes and contest actions.
- Admin screens to edit/reorder/archive questions and inspect submissions.
- A dedicated final-result freeze/approval workflow.
- Automated RLS and API integration tests.
- More robust retry/idempotency handling and operational monitoring.
- Browser focus/visibility event logging only if the college adopts a transparent anti-cheating policy. Avoid claiming that tab-switch detection prevents cheating.

## 14. Helpful references

- [Next.js App Router documentation](https://nextjs.org/docs/app)
- [Supabase Next.js Auth quickstart](https://supabase.com/docs/guides/auth/quickstarts/nextjs)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Judge0 CE API documentation](https://ce.judge0.com/)
- [Judge0 submission creation API](https://github.com/judge0/judge0/blob/master/docs/api/submissions/create_a_submission.md)
