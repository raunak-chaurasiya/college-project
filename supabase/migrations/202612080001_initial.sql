-- CodeArena college coding competition schema.
-- Run this migration in Supabase SQL Editor or with Supabase CLI.

create extension if not exists pgcrypto;

do $$ begin
  create type public.profile_role as enum ('participant', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.contest_status as enum ('draft', 'scheduled', 'live', 'ended');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.question_difficulty as enum ('easy', 'medium', 'hard');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  student_number text unique,
  program text not null,
  study_year text not null,
  division text,
  role public.profile_role not null default 'participant',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('beginner', 'advanced')),
  name text not null,
  description text not null,
  sort_order integer not null default 0
);

insert into public.tracks (code, name, description, sort_order) values
  ('beginner', 'Beginner · Basic Coding', 'Simple input/output and beginner-friendly logic-to-code problems. Python is recommended for new coders; C, C++ and Java are also supported.', 1),
  ('advanced', 'Advanced · Programming Challenge', 'Algorithmic problem solving, arrays, strings and structured programming challenges.', 2)
on conflict (code) do update set name = excluded.name, description = excluded.description, sort_order = excluded.sort_order;

create table if not exists public.contests (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  status public.contest_status not null default 'draft',
  duration_minutes integer not null default 60 check (duration_minutes between 15 and 180),
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contest_participants (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  track_id uuid not null references public.tracks(id),
  registered_at timestamptz not null default now(),
  started_at timestamptz,
  ends_at timestamptz,
  unique (contest_id, user_id),
  check ((started_at is null and ends_at is null) or (started_at is not null and ends_at is not null and ends_at > started_at))
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  statement_md text not null,
  difficulty public.question_difficulty not null default 'easy',
  max_points integer not null check (max_points between 1 and 500),
  input_format text not null default '',
  output_format text not null default '',
  constraints text not null default '',
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.contest_questions (
  contest_id uuid not null references public.contests(id) on delete cascade,
  track_id uuid not null references public.tracks(id),
  question_id uuid not null references public.questions(id) on delete cascade,
  position integer not null default 1,
  primary key (contest_id, question_id),
  unique (contest_id, track_id, position)
);

create table if not exists public.test_cases (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  position integer not null,
  input text not null default '',
  expected_output text not null,
  is_sample boolean not null default false,
  points integer not null default 1 check (points >= 0),
  unique (question_id, position)
);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.contests(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  language text not null check (language in ('C', 'C++', 'Python', 'Java')),
  source_code text not null check (char_length(source_code) <= 50000),
  status text not null default 'queued' check (status in ('queued','processing','accepted','partial','wrong_answer','compile_error','runtime_error','time_limit_exceeded','evaluation_error')),
  score integer not null default 0,
  max_score integer not null,
  passed_tests integer not null default 0,
  total_tests integer not null default 0,
  runtime_seconds numeric(10,4),
  memory_kb integer,
  error_summary text,
  created_at timestamptz not null default now(),
  evaluated_at timestamptz
);

create index if not exists idx_participants_user_contest on public.contest_participants(user_id, contest_id);
create index if not exists idx_submissions_contest_user on public.submissions(contest_id, user_id);
create index if not exists idx_submissions_contest_question on public.submissions(contest_id, question_id);
create index if not exists idx_test_cases_question on public.test_cases(question_id, is_sample, position);

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, student_number, program, study_year, division)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name',''), 'Student'),
    nullif(new.raw_user_meta_data->>'student_number',''),
    coalesce(nullif(new.raw_user_meta_data->>'program',''), 'Other'),
    coalesce(nullif(new.raw_user_meta_data->>'study_year',''), 'Other'),
    nullif(new.raw_user_meta_data->>'division','')
  ) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Updated timestamps for the profile and contest tables.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles for each row execute procedure public.set_updated_at();
drop trigger if exists contests_set_updated_at on public.contests;
create trigger contests_set_updated_at before update on public.contests for each row execute procedure public.set_updated_at();

-- Do not expose privileged fields through client-side API access.
alter table public.profiles enable row level security;
alter table public.tracks enable row level security;
alter table public.contests enable row level security;
alter table public.contest_participants enable row level security;
alter table public.questions enable row level security;
alter table public.contest_questions enable row level security;
alter table public.test_cases enable row level security;
alter table public.submissions enable row level security;

drop policy if exists "profiles read self or admin" on public.profiles;
create policy "profiles read self or admin" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles insert self" on public.profiles;
create policy "profiles insert self" on public.profiles for insert to authenticated with check (id = auth.uid() and role = 'participant');
drop policy if exists "profiles update self limited" on public.profiles;
-- Students do not update protected identity/role fields directly. Faculty edits profiles through trusted admin tooling.

create policy "tracks visible to authenticated" on public.tracks for select to authenticated using (true);
create policy "admins manage tracks" on public.tracks for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "contests visible when published" on public.contests for select to authenticated using (status <> 'draft' or public.is_admin());
create policy "admins manage contests" on public.contests for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "participants read own registration" on public.contest_participants for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "admins manage participants" on public.contest_participants for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "questions visible to assigned track" on public.questions for select to authenticated using (
  public.is_admin() or exists (
    select 1 from public.contest_questions cq
    join public.contest_participants cp on cp.contest_id = cq.contest_id and cp.track_id = cq.track_id
    join public.contests c on c.id = cq.contest_id
    where cq.question_id = questions.id and cp.user_id = auth.uid()
      and cp.started_at is not null and cp.ends_at > now() and c.status = 'live' and (c.ends_at is null or c.ends_at > now())
  )
);
create policy "admins manage questions" on public.questions for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "contest question list for own track" on public.contest_questions for select to authenticated using (
  public.is_admin() or exists (select 1 from public.contest_participants cp join public.contests c on c.id = cp.contest_id where cp.contest_id = contest_questions.contest_id and cp.track_id = contest_questions.track_id and cp.user_id = auth.uid() and cp.started_at is not null and cp.ends_at > now() and c.status = 'live' and (c.ends_at is null or c.ends_at > now()))
);
create policy "admins manage contest questions" on public.contest_questions for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "sample cases only" on public.test_cases for select to authenticated using (
  is_sample = true and (public.is_admin() or exists (
    select 1 from public.contest_questions cq
    join public.contest_participants cp on cp.contest_id = cq.contest_id and cp.track_id = cq.track_id
    join public.contests c on c.id = cq.contest_id
    where cq.question_id = test_cases.question_id and cp.user_id = auth.uid()
      and cp.started_at is not null and cp.ends_at > now() and c.status = 'live' and (c.ends_at is null or c.ends_at > now())
  ))
);
create policy "admins manage test cases" on public.test_cases for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "students read own submissions" on public.submissions for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "admins manage submissions" on public.submissions for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Score the best attempt for each student/question. The service-role API reads this view.
create or replace view public.leaderboard_scores as
with best as (
  select s.contest_id, s.user_id, cp.track_id, s.question_id,
         max(s.score) as best_score,
         max(s.max_score) as max_score,
         bool_or(s.score >= s.max_score) as solved,
         min(s.created_at) filter (where s.score >= s.max_score) as solved_at
  from public.submissions s
  join public.contest_participants cp on cp.contest_id = s.contest_id and cp.user_id = s.user_id
  where s.status in ('accepted','partial','wrong_answer','compile_error','runtime_error','time_limit_exceeded')
  group by s.contest_id, s.user_id, cp.track_id, s.question_id
)
select contest_id, user_id, track_id,
       sum(best_score)::integer as total_score,
       count(*) filter (where solved)::integer as solved_count,
       min(solved_at) as first_solved_at
from best
group by contest_id, user_id, track_id;

revoke update, delete on public.profiles from authenticated;

grant select, insert on public.profiles to authenticated;
grant select on public.tracks, public.contests, public.contest_participants,
  public.questions, public.contest_questions, public.test_cases, public.submissions to authenticated;
revoke all on public.leaderboard_scores from anon, authenticated;
grant select on public.leaderboard_scores to service_role;
grant all on public.profiles, public.tracks, public.contests, public.contest_participants,
  public.questions, public.contest_questions, public.test_cases, public.submissions to service_role;
