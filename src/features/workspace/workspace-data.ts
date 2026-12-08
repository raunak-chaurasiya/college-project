import type { SupabaseClient } from "@supabase/supabase-js";
import { getServerRemainingMs } from "@/lib/timer";
import type {
  ContestStatus,
  Database,
  ParticipantSubmissionStatus,
  ProfileRole,
  QuestionDifficulty,
  TrackName,
} from "@/types/database";

export type WorkspaceQuestionSummary = {
  id: string;
  title: string;
  difficulty: QuestionDifficulty;
  marks: number;
  display_order: number;
  best_score: number;
  solved: boolean;
  attempts: number;
};

export type WorkspaceSampleCase = {
  id: string;
  display_order: number;
  input_data: string;
  expected_output: string;
};

export type WorkspaceQuestionDetail = WorkspaceQuestionSummary & {
  statement: string;
  input_format: string;
  output_format: string;
  constraints: string;
  execution_time_limit: number;
  memory_limit: number;
  samples: WorkspaceSampleCase[];
};

export type ContestLobbyData = {
  userId: string;
  role: ProfileRole;
  serverNowIso: string;
  contest: {
    id: string;
    title: string;
    description: string;
    status: ContestStatus;
    duration_minutes: number;
    start_at: string | null;
    end_at: string | null;
  };
  tracks: {
    id: string;
    name: TrackName;
    title: string;
    description: string;
  }[];
  participant: {
    id: string;
    track_id: string;
    track_name: TrackName | null;
    track_title: string | null;
    started_at: string | null;
    expires_at: string | null;
    submission_status: ParticipantSubmissionStatus;
  } | null;
  questions: WorkspaceQuestionSummary[];
  solvedCount: number;
  expired: boolean;
};

export async function getContestLobbyData(
  supabase: SupabaseClient<Database>,
  contestId: string,
  userId: string,
): Promise<ContestLobbyData | null> {
  const serverNow = new Date();
  const serverNowMs = serverNow.getTime();

  const [
    { data: contest },
    { data: tracks },
    { data: participant },
    { data: profile },
  ] = await Promise.all([
    supabase
      .from("contests")
      .select("id,title,description,status,duration_minutes,start_at,end_at")
      .eq("id", contestId)
      .maybeSingle(),
    supabase
      .from("tracks")
      .select("id,name,title,description")
      .eq("contest_id", contestId)
      .order("name"),
    supabase
      .from("contest_participants")
      .select("id,track_id,started_at,expires_at,submission_status")
      .eq("contest_id", contestId)
      .eq("student_id", userId)
      .maybeSingle(),
    supabase.from("profiles").select("role").eq("id", userId).maybeSingle(),
  ]);

  if (!contest) return null;

  const sortedTracks = [...(tracks || [])].sort((a, b) =>
    a.name === "beginner" ? -1 : b.name === "beginner" ? 1 : 0,
  );

  const matchedTrack = participant
    ? sortedTracks.find((t) => t.id === participant.track_id) || null
    : null;

  const contestEnded = Boolean(
    contest.status !== "live" ||
      (contest.end_at && new Date(contest.end_at).getTime() <= serverNowMs),
  );
  const expired = Boolean(
    participant?.started_at &&
      (getServerRemainingMs(participant.expires_at, serverNowMs) <= 0 ||
        participant.submission_status === "submitted" ||
        participant.submission_status === "expired" ||
        contestEnded),
  );

  let questions: WorkspaceQuestionSummary[] = [];
  if (participant?.started_at) {
    const [{ data: questionRows }, { data: submissionRows }] = await Promise.all([
      supabase
        .from("questions")
        .select("id,title,difficulty,marks,display_order")
        .eq("track_id", participant.track_id)
        .order("display_order"),
      supabase
        .from("submissions")
        .select("question_id,score")
        .eq("participant_id", participant.id),
    ]);

    const bestScoreMap = new Map<string, { best: number; count: number }>();
    for (const sub of submissionRows || []) {
      const current = bestScoreMap.get(sub.question_id) || {
        best: 0,
        count: 0,
      };
      current.count += 1;
      if (sub.score > current.best) current.best = sub.score;
      bestScoreMap.set(sub.question_id, current);
    }

    questions = (questionRows || []).map((q) => {
      const stats = bestScoreMap.get(q.id) || { best: 0, count: 0 };
      return {
        id: q.id,
        title: q.title,
        difficulty: q.difficulty,
        marks: q.marks,
        display_order: q.display_order,
        best_score: stats.best,
        solved: q.marks > 0 && stats.best >= q.marks,
        attempts: stats.count,
      };
    });
  }

  return {
    userId,
    role: profile?.role ?? "student",
    serverNowIso: serverNow.toISOString(),
    contest,
    tracks: sortedTracks,
    participant: participant
      ? {
          id: participant.id,
          track_id: participant.track_id,
          track_name: matchedTrack?.name ?? null,
          track_title: matchedTrack?.title ?? null,
          started_at: participant.started_at,
          expires_at: participant.expires_at,
          submission_status: participant.submission_status,
        }
      : null,
    questions,
    solvedCount: questions.filter((q) => q.solved).length,
    expired,
  };
}
