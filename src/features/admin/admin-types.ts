import type {
  ContestStatus,
  ParticipantSubmissionStatus,
  QuestionDifficulty,
  SubmissionStatus,
  TrackName,
} from "@/types/database";

export type AdminTrack = {
  id: string;
  contest_id: string;
  name: TrackName;
  title: string;
  description: string;
};

export type AdminContest = {
  id: string;
  title: string;
  slug: string;
  description: string;
  start_at: string | null;
  end_at: string | null;
  duration_minutes: number;
  status: ContestStatus;
  registration_open: boolean;
  results_frozen: boolean;
  results_frozen_at: string | null;
  is_common_final_round: boolean;
  created_at: string;
  tracks: AdminTrack[];
  participant_count: number;
  started_count: number;
};

export type AdminTestCase = {
  id?: string;
  input_data: string;
  expected_output: string;
  is_sample: boolean;
  points: number;
  display_order?: number;
};

export type AdminQuestion = {
  id: string;
  track_id: string;
  track_name: TrackName;
  track_title: string;
  title: string;
  statement: string;
  difficulty: QuestionDifficulty;
  marks: number;
  execution_time_limit: number;
  memory_limit: number;
  input_format: string;
  output_format: string;
  constraints: string;
  display_order: number;
  test_cases: AdminTestCase[];
};

export type AdminParticipant = {
  id: string;
  full_name: string;
  student_number: string;
  email: string;
  program: string;
  study_year: string;
  division: string;
  track: string;
  track_code: string;
  registered_at: string;
  started_at: string | null;
  ends_at: string | null;
  submission_status: ParticipantSubmissionStatus;
};

export type AdminSubmission = {
  id: string;
  student_name: string;
  student_number: string;
  program: string;
  academic_year: string;
  track_name: string;
  track_title: string;
  question_title: string;
  language: string;
  status: SubmissionStatus;
  score: number;
  max_score: number;
  passed_test_cases: number;
  total_test_cases: number;
  execution_time: number | null;
  memory_used: number | null;
  created_at: string;
};

export type AdminAuditEntry = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  profiles?: { full_name: string; email: string } | null;
};
