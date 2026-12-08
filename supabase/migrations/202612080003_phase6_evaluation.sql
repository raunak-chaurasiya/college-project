-- Phase 6: Add memory_limit_exceeded status and update leaderboard view.

alter type public.submission_status add value if not exists 'memory_limit_exceeded';

create or replace view public.leaderboard_scores as
with best as (
  select
    cp.contest_id,
    cp.student_id,
    cp.track_id,
    s.question_id,
    max(s.score) as best_score,
    max(s.max_score) as max_score,
    bool_or(s.max_score > 0 and s.score >= s.max_score) as solved,
    min(s.created_at) filter (where s.max_score > 0 and s.score >= s.max_score) as solved_at
  from public.submissions s
  join public.contest_participants cp on cp.id = s.participant_id
  where s.status::text in (
    'accepted',
    'partial',
    'wrong_answer',
    'compile_error',
    'runtime_error',
    'time_limit_exceeded',
    'memory_limit_exceeded'
  )
  group by cp.contest_id, cp.student_id, cp.track_id, s.question_id
)
select
  contest_id,
  student_id,
  track_id,
  sum(best_score)::integer as total_score,
  count(*) filter (where solved)::integer as solved_count,
  min(solved_at) as first_solved_at
from best
group by contest_id, student_id, track_id;

revoke all on public.leaderboard_scores from anon, authenticated;
grant select on public.leaderboard_scores to service_role;
