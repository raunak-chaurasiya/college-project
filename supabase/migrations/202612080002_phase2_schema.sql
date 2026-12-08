-- Phase 2: CodeArena database architecture, RLS hardening, and server-side timer RPC.
-- Evolves the initial MVP scaffold (202612080001_initial.sql) into the Phase 2 schema.
-- Safe to run sequentially after 202612080001_initial.sql on a fresh or existing MVP database.

create extension if not exists pgcrypto;

-- 1. Drop legacy scaffold view/tables that are restructured in Phase 2
drop view if exists public.leaderboard_scores;
drop table if exists public.submissions cascade;
drop table if exists public.test_cases cascade;
drop table if exists public.contest_questions cascade;
drop table if exists public.questions cascade;
drop table if exists public.contest_participants cascade;
drop table if exists public.tracks cascade;
drop table if exists public.contests cascade;

-- 2. Enums
do $$ begin
  create type public.profile_role_v2 as enum ('student', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.contest_status as enum ('draft', 'scheduled', 'live', 'ended');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.question_difficulty as enum ('easy', 'medium', 'hard');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.participant_submission_status as enum (
    'not_started',
    'in_progress',
    'submitted',
    'expired'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.submission_status as enum (
    'queued',
    'processing',
    'accepted',
    'partial',
    'wrong_answer',
    'compile_error',
    'runtime_error',
    'time_limit_exceeded',
    'evaluation_error'
  );
exception when duplicate_object then null; end $$;

-- 3. Profiles (linked 1:1 with auth.users; never stores passwords)
do $$
declare
  has_study_year boolean;
  has_email boolean;
  role_udt text;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'study_year'
  ) into has_study_year;

  if has_study_year then
    alter table public.profiles rename column study_year to academic_year;
  end if;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'email'
  ) into has_email;

  if not has_email then
    alter table public.profiles add column email text;
    update public.profiles p
    set email = u.email
    from auth.users u
    where p.id = u.id and p.email is null;
    update public.profiles set email = id::text || '@pending.local' where email is null;
    alter table public.profiles alter column email set not null;
  end if;

  select udt_name into role_udt
  from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles' and column_name = 'role';

  if role_udt = 'profile_role' then
    alter table public.profiles alter column role drop default;
    alter table public.profiles
      alter column role type public.profile_role_v2
      using (case when role::text = 'admin' then 'admin'::public.profile_role_v2 else 'student'::public.profile_role_v2 end);
    alter table public.profiles alter column role set default 'student';
  end if;
end $$;

create unique index if not exists idx_profiles_email_unique on public.profiles (lower(email));
create index if not exists idx_profiles_student_number on public.profiles (student_number) where student_number is not null;

-- 4. Contests
create table public.contests (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) >= 3),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  description text not null default '',
  start_at timestamptz,
  end_at timestamptz,
  duration_minutes integer not null default 60 check (duration_minutes between 15 and 180),
  status public.contest_status not null default 'draft',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at is null or start_at is null or end_at > start_at)
);

create index idx_contests_status_created on public.contests (status, created_at desc);

-- 5. Tracks (scoped to a contest: beginner | advanced)
create table public.tracks (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests(id) on delete cascade,
  name text not null check (name in ('beginner', 'advanced')),
  title text not null,
  description text not null default '',
  created_at timestamptz not null default now(),
  unique (contest_id, name),
  unique (contest_id, id)
);

create index idx_tracks_contest on public.tracks (contest_id);

-- 6. Contest Participants (one track per contest per student)
create table public.contest_participants (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests(id) on delete cascade,
  track_id uuid not null,
  student_id uuid not null references public.profiles(id) on delete cascade,
  registered_at timestamptz not null default now(),
  started_at timestamptz,
  expires_at timestamptz,
  submission_status public.participant_submission_status not null default 'not_started',
  unique (contest_id, student_id),
  foreign key (contest_id, track_id) references public.tracks(contest_id, id) on delete restrict,
  check (
    (started_at is null and expires_at is null)
    or (started_at is not null and expires_at is not null and expires_at > started_at)
  )
);

create index idx_participants_contest_track on public.contest_participants (contest_id, track_id);
create index idx_participants_student_contest on public.contest_participants (student_id, contest_id);

-- 7. Questions (scoped to a track)
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.tracks(id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 3),
  statement text not null check (char_length(trim(statement)) >= 10),
  constraints text not null default '',
  input_format text not null default '',
  output_format text not null default '',
  difficulty public.question_difficulty not null default 'easy',
  marks integer not null check (marks between 1 and 500),
  execution_time_limit integer not null default 2000 check (execution_time_limit between 500 and 15000),
  memory_limit integer not null default 256000 check (memory_limit between 16384 and 524288),
  display_order integer not null default 1 check (display_order >= 1),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (track_id, display_order)
);

create index idx_questions_track_order on public.questions (track_id, display_order);

-- 8. Test Cases (sample cases visible to track participants; hidden cases server/admin only)
create table public.test_cases (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  input_data text not null default '',
  expected_output text not null,
  is_sample boolean not null default false,
  points integer not null default 1 check (points >= 0),
  display_order integer not null default 1 check (display_order >= 1),
  unique (question_id, display_order)
);

create index idx_test_cases_question_sample on public.test_cases (question_id, is_sample, display_order);

-- 9. Submissions
create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.contest_participants(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  language text not null check (language in ('C', 'C++', 'Python', 'Java')),
  source_code text not null check (char_length(source_code) between 1 and 50000),
  status public.submission_status not null default 'queued',
  score integer not null default 0 check (score >= 0),
  max_score integer not null default 0 check (max_score >= 0),
  passed_test_cases integer not null default 0 check (passed_test_cases >= 0),
  total_test_cases integer not null default 0 check (total_test_cases >= 0),
  execution_time numeric(10,4),
  memory_used integer,
  error_summary text,
  created_at timestamptz not null default now(),
  evaluated_at timestamptz
);

create index idx_submissions_participant_created on public.submissions (participant_id, created_at desc);
create index idx_submissions_participant_question on public.submissions (participant_id, question_id, score desc);
create index idx_submissions_question_status on public.submissions (question_id, status);

-- 10. Functions & Triggers
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (
    id,
    full_name,
    student_number,
    email,
    program,
    academic_year,
    division,
    role
  )
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'Student'),
    nullif(trim(new.raw_user_meta_data->>'student_number'), ''),
    coalesce(nullif(trim(new.email), ''), new.id::text || '@pending.local'),
    coalesce(nullif(trim(new.raw_user_meta_data->>'program'), ''), 'Other'),
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'academic_year'), ''),
      nullif(trim(new.raw_user_meta_data->>'study_year'), ''),
      'Other'
    ),
    nullif(trim(new.raw_user_meta_data->>'division'), ''),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute procedure public.set_updated_at();

drop trigger if exists contests_set_updated_at on public.contests;
create trigger contests_set_updated_at
  before update on public.contests
  for each row execute procedure public.set_updated_at();

-- Server-authoritative 60-minute timer start RPC.
-- Locks the participant row, verifies contest window against database clock,
-- and records started_at + expires_at once without trusting browser timestamps.
create or replace function public.start_contest_attempt(
  p_contest_id uuid,
  p_student_id uuid
)
returns table (
  participant_id uuid,
  started_at timestamptz,
  expires_at timestamptz,
  submission_status public.participant_submission_status,
  already_started boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_contest record;
  v_participant record;
  v_raw_expiry timestamptz;
  v_final_expiry timestamptz;
begin
  select id, status, duration_minutes, start_at, end_at
  into v_contest
  from public.contests
  where id = p_contest_id;

  if not found then
    raise exception 'CONTEST_NOT_FOUND';
  end if;

  if v_contest.status <> 'live' then
    raise exception 'CONTEST_NOT_LIVE';
  end if;

  if v_contest.start_at is not null and v_now < v_contest.start_at then
    raise exception 'CONTEST_NOT_STARTED';
  end if;

  if v_contest.end_at is not null and v_now >= v_contest.end_at then
    raise exception 'CONTEST_ENDED';
  end if;

  select cp.id, cp.started_at, cp.expires_at, cp.submission_status
  into v_participant
  from public.contest_participants cp
  where cp.contest_id = p_contest_id and cp.student_id = p_student_id
  for update;

  if not found then
    raise exception 'PARTICIPANT_NOT_FOUND';
  end if;

  if v_participant.started_at is not null and v_participant.expires_at is not null then
    return query
    select
      v_participant.id,
      v_participant.started_at,
      v_participant.expires_at,
      v_participant.submission_status,
      true;
    return;
  end if;

  v_raw_expiry := v_now + make_interval(mins => v_contest.duration_minutes);
  v_final_expiry := case
    when v_contest.end_at is not null then least(v_raw_expiry, v_contest.end_at)
    else v_raw_expiry
  end;

  if v_final_expiry <= v_now then
    raise exception 'CONTEST_ENDED';
  end if;

  update public.contest_participants cp
  set
    started_at = v_now,
    expires_at = v_final_expiry,
    submission_status = 'in_progress'
  where cp.id = v_participant.id
  returning cp.id, cp.started_at, cp.expires_at, cp.submission_status
  into v_participant;

  return query
  select
    v_participant.id,
    v_participant.started_at,
    v_participant.expires_at,
    v_participant.submission_status,
    false;
end;
$$;

revoke all on function public.start_contest_attempt(uuid, uuid) from public, anon, authenticated;
grant execute on function public.start_contest_attempt(uuid, uuid) to service_role;

-- 11. Row Level Security
alter table public.profiles enable row level security;
alter table public.contests enable row level security;
alter table public.tracks enable row level security;
alter table public.contest_participants enable row level security;
alter table public.questions enable row level security;
alter table public.test_cases enable row level security;
alter table public.submissions enable row level security;

-- Profiles RLS
drop policy if exists "profiles read self or admin" on public.profiles;
create policy "profiles read self or admin"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles insert self" on public.profiles;
create policy "profiles insert self"
  on public.profiles for insert to authenticated
  with check (id = auth.uid() and role = 'student');

drop policy if exists "admins manage profiles" on public.profiles;
create policy "admins manage profiles"
  on public.profiles for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Contests RLS
create policy "contests visible when published"
  on public.contests for select to authenticated
  using (status <> 'draft' or public.is_admin());

create policy "admins manage contests"
  on public.contests for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Tracks RLS
create policy "tracks visible for published contests"
  on public.tracks for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.contests c
      where c.id = tracks.contest_id and c.status <> 'draft'
    )
  );

create policy "admins manage tracks"
  on public.tracks for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Contest Participants RLS
create policy "participants read own registration"
  on public.contest_participants for select to authenticated
  using (student_id = auth.uid() or public.is_admin());

create policy "admins manage participants"
  on public.contest_participants for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Questions RLS (only visible to active, started participants in matching track)
create policy "questions visible to active track participants"
  on public.questions for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.contest_participants cp
      join public.contests c on c.id = cp.contest_id
      where cp.track_id = questions.track_id
        and cp.student_id = auth.uid()
        and cp.started_at is not null
        and cp.expires_at > now()
        and c.status = 'live'
        and (c.end_at is null or c.end_at > now())
    )
  );

create policy "admins manage questions"
  on public.questions for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Test Cases RLS (hidden test cases strictly blocked from students)
create policy "sample test cases only for active track participants"
  on public.test_cases for select to authenticated
  using (
    public.is_admin()
    or (
      is_sample = true
      and exists (
        select 1
        from public.questions q
        join public.contest_participants cp on cp.track_id = q.track_id
        join public.contests c on c.id = cp.contest_id
        where q.id = test_cases.question_id
          and cp.student_id = auth.uid()
          and cp.started_at is not null
          and cp.expires_at > now()
          and c.status = 'live'
          and (c.end_at is null or c.end_at > now())
      )
    )
  );

create policy "admins manage test cases"
  on public.test_cases for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Submissions RLS
create policy "students read own submissions"
  on public.submissions for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1
      from public.contest_participants cp
      where cp.id = submissions.participant_id
        and cp.student_id = auth.uid()
    )
  );

create policy "admins manage submissions"
  on public.submissions for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 12. Leaderboard View (service-role only)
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
  where s.status in (
    'accepted',
    'partial',
    'wrong_answer',
    'compile_error',
    'runtime_error',
    'time_limit_exceeded'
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

-- 13. Privileges
revoke update, delete on public.profiles from authenticated;
grant select, insert on public.profiles to authenticated;
grant select on public.contests, public.tracks, public.contest_participants,
  public.questions, public.test_cases, public.submissions to authenticated;

revoke all on public.leaderboard_scores from anon, authenticated;
grant select on public.leaderboard_scores to service_role;

grant all on public.profiles, public.contests, public.tracks, public.contest_participants,
  public.questions, public.test_cases, public.submissions to service_role;
