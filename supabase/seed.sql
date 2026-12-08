-- Demo contest, tracks, questions, and sample/hidden test cases for ITronix 2026.
-- Run after 202612080001_initial.sql and 202612080002_phase2_schema.sql.

do $$
declare
  v_contest_id uuid;
  v_beginner_track_id uuid;
  v_advanced_track_id uuid;
  v_q1_id uuid;
  v_q2_id uuid;
  v_q3_id uuid;
  v_q4_id uuid;
begin
  insert into public.contests (title, slug, description, status, duration_minutes)
  values (
    'ITronix 2026 College Coding Challenge',
    'itronix-2026',
    'A 60-minute college coding competition across Beginner and Advanced tracks for FYBSc CS, FYBSc IT, FYBCA, SYBCA, TYBCA, and Commerce students.',
    'live',
    60
  )
  on conflict (slug) do update set
    title = excluded.title,
    description = excluded.description,
    status = 'live',
    duration_minutes = 60
  returning id into v_contest_id;

  insert into public.tracks (contest_id, name, title, description)
  values (
    v_contest_id,
    'beginner',
    'Beginner Track',
    'Simple input/output and foundational logic-to-code problems. Python is recommended; C, C++, and Java are supported.'
  )
  on conflict (contest_id, name) do update set
    title = excluded.title,
    description = excluded.description
  returning id into v_beginner_track_id;

  insert into public.tracks (contest_id, name, title, description)
  values (
    v_contest_id,
    'advanced',
    'Advanced Track',
    'Algorithmic problem solving with arrays, strings, hashing, and strict time/memory bounds.'
  )
  on conflict (contest_id, name) do update set
    title = excluded.title,
    description = excluded.description
  returning id into v_advanced_track_id;

  -- Skip re-seeding questions if this demo contest already has questions
  if exists (select 1 from public.questions where track_id in (v_beginner_track_id, v_advanced_track_id)) then
    return;
  end if;

  -- Beginner Question 1
  insert into public.questions (
    track_id, title, statement, constraints, input_format, output_format,
    difficulty, marks, execution_time_limit, memory_limit, display_order
  )
  values (
    v_beginner_track_id,
    'Sum of Two Numbers',
    'Read two integers from standard input and print their sum.',
    '-10^9 <= A, B <= 10^9',
    'A single line containing two space-separated integers A and B.',
    'Print one integer: A + B.',
    'easy',
    10,
    2000,
    256000,
    1
  )
  returning id into v_q1_id;

  insert into public.test_cases (question_id, input_data, expected_output, is_sample, points, display_order) values
    (v_q1_id, '14 28' || chr(10), '42' || chr(10), true, 0, 1),
    (v_q1_id, '-5 12' || chr(10), '7' || chr(10), false, 1, 2),
    (v_q1_id, '0 0' || chr(10), '0' || chr(10), false, 1, 3),
    (v_q1_id, '1000000000 1000000000' || chr(10), '2000000000' || chr(10), false, 2, 4);

  -- Beginner Question 2
  insert into public.questions (
    track_id, title, statement, constraints, input_format, output_format,
    difficulty, marks, execution_time_limit, memory_limit, display_order
  )
  values (
    v_beginner_track_id,
    'Count Passing Scores',
    'Given N student scores and a passing threshold P, count how many students scored at least P.',
    '1 <= N <= 1000; 0 <= P, score <= 100',
    'First line contains two integers N and P. Second line contains N space-separated integers.',
    'Print a single integer: the count of scores >= P.',
    'easy',
    20,
    2000,
    256000,
    2
  )
  returning id into v_q2_id;

  insert into public.test_cases (question_id, input_data, expected_output, is_sample, points, display_order) values
    (v_q2_id, '5 40' || chr(10) || '35 40 72 19 88' || chr(10), '3' || chr(10), true, 0, 1),
    (v_q2_id, '4 50' || chr(10) || '10 20 30 49' || chr(10), '0' || chr(10), false, 1, 2),
    (v_q2_id, '3 0' || chr(10) || '0 100 50' || chr(10), '3' || chr(10), false, 1, 3),
    (v_q2_id, '6 75' || chr(10) || '75 74 76 100 0 75' || chr(10), '4' || chr(10), false, 2, 4);

  -- Advanced Question 1
  insert into public.questions (
    track_id, title, statement, constraints, input_format, output_format,
    difficulty, marks, execution_time_limit, memory_limit, display_order
  )
  values (
    v_advanced_track_id,
    'Maximum Contiguous Subarray Sum',
    'Given an array of N integers, determine the maximum possible sum of a non-empty contiguous subarray.',
    '1 <= N <= 100000; -10000 <= A[i] <= 10000',
    'First line contains integer N. Second line contains N space-separated integers.',
    'Print a single integer: the maximum contiguous subarray sum.',
    'medium',
    30,
    2000,
    256000,
    1
  )
  returning id into v_q3_id;

  insert into public.test_cases (question_id, input_data, expected_output, is_sample, points, display_order) values
    (v_q3_id, '5' || chr(10) || '-2 1 -3 4 -1' || chr(10), '4' || chr(10), true, 0, 1),
    (v_q3_id, '5' || chr(10) || '5 4 -1 7 8' || chr(10), '23' || chr(10), false, 2, 2),
    (v_q3_id, '5' || chr(10) || '-8 -3 -6 -2 -5' || chr(10), '-2' || chr(10), false, 2, 3),
    (v_q3_id, '7' || chr(10) || '4 -1 2 1 -5 4 3' || chr(10), '7' || chr(10), false, 2, 4);

  -- Advanced Question 2
  insert into public.questions (
    track_id, title, statement, constraints, input_format, output_format,
    difficulty, marks, execution_time_limit, memory_limit, display_order
  )
  values (
    v_advanced_track_id,
    'First Unique Character Index',
    'Given a lowercase string S, find the 0-based index of the first character that appears exactly once in S. If no such character exists, print -1.',
    '1 <= |S| <= 100000; S contains lowercase English letters a-z',
    'A single line containing the string S.',
    'Print the 0-based index, or -1 if none exists.',
    'medium',
    30,
    2000,
    256000,
    2
  )
  returning id into v_q4_id;

  insert into public.test_cases (question_id, input_data, expected_output, is_sample, points, display_order) values
    (v_q4_id, 'codearena' || chr(10), '0' || chr(10), true, 0, 1),
    (v_q4_id, 'aabbcc' || chr(10), '-1' || chr(10), false, 2, 2),
    (v_q4_id, 'itronix' || chr(10), '1' || chr(10), false, 2, 3),
    (v_q4_id, 'z' || chr(10), '0' || chr(10), false, 2, 4);
end $$;
