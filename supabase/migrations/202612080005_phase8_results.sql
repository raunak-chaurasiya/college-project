-- Phase 8: Scoring, leaderboard tie-breakers, final result freezing, and common final round support.

alter table public.contests
  add column if not exists results_frozen boolean not null default false,
  add column if not exists results_frozen_at timestamptz,
  add column if not exists results_frozen_by uuid references public.profiles(id) on delete set null,
  add column if not exists is_common_final_round boolean not null default false;

create table if not exists public.contest_results (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests(id) on delete cascade,
  track_id uuid not null references public.tracks(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  rank integer not null check (rank >= 1),
  total_score integer not null default 0,
  solved_count integer not null default 0,
  wrong_attempts integer not null default 0,
  final_score_at timestamptz,
  question_breakdown jsonb not null default '[]'::jsonb,
  frozen_at timestamptz not null default now(),
  unique (contest_id, student_id)
);

create index if not exists idx_contest_results_contest_track_rank
  on public.contest_results (contest_id, track_id, rank asc);

alter table public.contest_results enable row level security;

drop policy if exists "participants read frozen contest results" on public.contest_results;
create policy "participants read frozen contest results"
  on public.contest_results for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.contest_participants cp
      where cp.contest_id = contest_results.contest_id
        and cp.student_id = auth.uid()
    )
  );

drop policy if exists "admins manage contest results" on public.contest_results;
create policy "admins manage contest results"
  on public.contest_results for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on public.contest_results from anon, authenticated;
grant select on public.contest_results to authenticated;
grant all on public.contest_results to service_role;

-- Update leaderboard_scores view with earliest final-score achievement time and wrong-attempt tie-breaker.
drop view if exists public.leaderboard_scores;
create view public.leaderboard_scores as
with valid_subs as (
  select
    cp.contest_id,
    cp.student_id,
    cp.track_id,
    s.question_id,
    least(s.score, q.marks) as capped_score,
    q.marks as question_marks,
    s.status::text as status,
    s.created_at
  from public.submissions s
  join public.contest_participants cp on cp.id = s.participant_id
  join public.questions q on q.id = s.question_id
  where s.status::text in (
    'accepted',
    'partial',
    'wrong_answer',
    'compile_error',
    'runtime_error',
    'time_limit_exceeded',
    'memory_limit_exceeded'
  )
),
per_question as (
  select
    contest_id,
    student_id,
    track_id,
    question_id,
    max(capped_score) as best_score,
    max(question_marks) as question_marks,
    bool_or(question_marks > 0 and capped_score >= question_marks) as solved,
    count(*) filter (where status <> 'accepted') as wrong_attempts
  from valid_subs
  group by contest_id, student_id, track_id, question_id
),
achieved_at as (
  select
    pq.contest_id,
    pq.student_id,
    pq.track_id,
    pq.question_id,
    pq.best_score,
    pq.solved,
    pq.wrong_attempts,
    min(vs.created_at) filter (where pq.best_score > 0 and vs.capped_score = pq.best_score) as best_achieved_at
  from per_question pq
  join valid_subs vs
    on vs.contest_id = pq.contest_id
   and vs.student_id = pq.student_id
   and vs.question_id = pq.question_id
  group by pq.contest_id, pq.student_id, pq.track_id, pq.question_id, pq.best_score, pq.solved, pq.wrong_attempts
)
select
  contest_id,
  student_id,
  track_id,
  sum(best_score)::integer as total_score,
  count(*) filter (where solved)::integer as solved_count,
  sum(wrong_attempts)::integer as wrong_attempts,
  max(best_achieved_at) as final_score_at
from achieved_at
group by contest_id, student_id, track_id;

revoke all on public.leaderboard_scores from anon, authenticated;
grant select on public.leaderboard_scores to service_role;
