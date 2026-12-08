import type { SupabaseClient } from "@supabase/supabase-js";
import { getServerRemainingMs } from "@/lib/timer";
import type {
  ContestLobbyData,
  WorkspaceQuestionDetail,
} from "@/features/workspace/workspace-data";
import type { Database } from "@/types/database";

export type QuestionWorkspaceData = {
  lobby: ContestLobbyData;
  question: WorkspaceQuestionDetail;
  previousQuestionId: string | null;
  nextQuestionId: string | null;
};

export async function getQuestionWorkspaceData(
  supabase: SupabaseClient<Database>,
  contestId: string,
  questionId: string,
  userId: string,
): Promise<QuestionWorkspaceData | null> {
  const serverNow = new Date();
  const serverNowMs = serverNow.getTime();

  const [
    { data: contest },
    { data: participant },
    { data: profile },
  ] = await Promise.all([
    supabase
      .from("contests")
      .select("id,title,description,status,duration_minutes,start_at,end_at")
      .eq("id", contestId)
      .maybeSingle(),
    supabase
      .from("contest_participants")
      .select("id,track_id,started_at,expires_at,submission_status")
      .eq("contest_id", contestId)
      .eq("student_id", userId)
      .maybeSingle(),
    supabase.from("profiles").select("role").eq("id", userId).maybeSingle(),
  ]);

  if (!contest || !participant?.started_at || !participant.expires_at) {
    return null;
  }

  const contestEnded = Boolean(
    contest.status !== "live" ||
      (contest.end_at && new Date(contest.end_at).getTime() <= serverNowMs),
  );
  const expired =
    getServerRemainingMs(participant.expires_at, serverNowMs) <= 0 ||
    participant.submission_status === "submitted" ||
    participant.submission_status === "expired" ||
    contestEnded;

  if (expired) {
    return null;
  }

  const [
    { data: tracks },
    { data: trackQuestions },
    { data: questionRow },
    { data: samples },
    { data: submissionRows },
  ] = await Promise.all([
    supabase
      .from("tracks")
      .select("id,name,title,description")
      .eq("contest_id", contestId)
      .order("name"),
    supabase
      .from("questions")
      .select("id,title,difficulty,marks,display_order")
      .eq("track_id", participant.track_id)
      .order("display_order"),
    supabase
      .from("questions")
      .select(
        "id,track_id,title,statement,difficulty,marks,input_format,output_format,constraints,execution_time_limit,memory_limit,display_order",
      )
      .eq("track_id", participant.track_id)
      .eq("id", questionId)
      .maybeSingle(),
    supabase
      .from("test_cases")
      .select("id,display_order,input_data,expected_output")
      .eq("question_id", questionId)
      .eq("is_sample", true)
      .order("display_order"),
    supabase
      .from("submissions")
      .select("question_id,score")
      .eq("participant_id", participant.id),
  ]);

  if (!questionRow) return null;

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

  const questions = (trackQuestions || []).map((q) => {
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

  const currentIdx = questions.findIndex((q) => q.id === questionId);
  const previousQuestionId =
    currentIdx > 0 ? questions[currentIdx - 1].id : null;
  const nextQuestionId =
    currentIdx >= 0 && currentIdx < questions.length - 1
      ? questions[currentIdx + 1].id
      : null;

  const currentStats = bestScoreMap.get(questionRow.id) || {
    best: 0,
    count: 0,
  };
  const matchedTrack = (tracks || []).find(
    (t) => t.id === participant.track_id,
  );

  return {
    lobby: {
      userId,
      role: profile?.role ?? "student",
      serverNowIso: serverNow.toISOString(),
      contest,
      tracks: tracks || [],
      participant: {
        id: participant.id,
        track_id: participant.track_id,
        track_name: matchedTrack?.name ?? null,
        track_title: matchedTrack?.title ?? null,
        started_at: participant.started_at,
        expires_at: participant.expires_at,
        submission_status: participant.submission_status,
      },
      questions,
      solvedCount: questions.filter((q) => q.solved).length,
      expired: false,
    },
    question: {
      id: questionRow.id,
      title: questionRow.title,
      difficulty: questionRow.difficulty,
      marks: questionRow.marks,
      display_order: questionRow.display_order,
      best_score: currentStats.best,
      solved: questionRow.marks > 0 && currentStats.best >= questionRow.marks,
      attempts: currentStats.count,
      statement: questionRow.statement,
      input_format: questionRow.input_format,
      output_format: questionRow.output_format,
      constraints: questionRow.constraints,
      execution_time_limit: questionRow.execution_time_limit,
      memory_limit: questionRow.memory_limit,
      samples: samples || [],
    },
    previousQuestionId,
    nextQuestionId,
  };
}
