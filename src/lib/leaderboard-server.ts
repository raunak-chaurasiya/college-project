import type { SupabaseClient } from "@supabase/supabase-js";
import {
  computeTrackLeaderboards,
  type QuestionBreakdownItem,
  type RankedLeaderboardRow,
} from "@/lib/leaderboard";
import { getRedisConnection } from "@/lib/queue";
import type { ContestStatus, Database, TrackName } from "@/types/database";

export type ContestLeaderboardResponse = {
  contest: {
    id: string;
    title: string;
    status: ContestStatus;
    results_frozen: boolean;
    results_frozen_at: string | null;
    is_common_final_round: boolean;
  };
  beginner: RankedLeaderboardRow[];
  advanced: RankedLeaderboardRow[];
  defaultTrack: TrackName;
};

function leaderboardCacheKey(contestId: string) {
  return `codearena:leaderboard:v1:${contestId}`;
}

export async function invalidateLeaderboardCache(contestId: string) {
  if (!process.env.REDIS_URL) return;
  try {
    await getRedisConnection().del(leaderboardCacheKey(contestId));
  } catch {
    // Ignore cache invalidation failure when Redis is unavailable
  }
}

export async function loadContestLeaderboards(
  adminDb: SupabaseClient<Database>,
  contestId: string,
  options?: { skipCache?: boolean },
): Promise<ContestLeaderboardResponse | null> {
  if (!options?.skipCache && process.env.REDIS_URL) {
    try {
      const cached = await getRedisConnection().get(
        leaderboardCacheKey(contestId),
      );
      if (cached) {
        return JSON.parse(cached) as ContestLeaderboardResponse;
      }
    } catch {
      // Fallback cleanly to PostgreSQL query
    }
  }

  const { data: contest } = await adminDb
    .from("contests")
    .select(
      "id,title,status,results_frozen,results_frozen_at,is_common_final_round",
    )
    .eq("id", contestId)
    .maybeSingle();

  if (!contest) return null;

  const [{ data: tracks }, { data: questions }, { data: participants }] =
    await Promise.all([
      adminDb
        .from("tracks")
        .select("id,name,title")
        .eq("contest_id", contestId),
      adminDb
        .from("tracks")
        .select("id")
        .eq("contest_id", contestId)
        .then(async ({ data: tRows }) => {
          const tIds = (tRows || []).map((t) => t.id);
          if (!tIds.length) return { data: [] };
          return adminDb
            .from("questions")
            .select("id,track_id,title,marks,display_order")
            .in("track_id", tIds)
            .order("display_order");
        }),
      adminDb
        .from("contest_participants")
        .select(
          "id,student_id,track_id,started_at,expires_at,submission_status,profiles(full_name,student_number,program,academic_year,division)",
        )
        .eq("contest_id", contestId),
    ]);

  const trackList = tracks || [];
  const questionList = questions || [];
  const participantList = participants || [];

  let payload: ContestLeaderboardResponse | null = null;

  if (contest.results_frozen) {
    const { data: frozenRows } = await adminDb
      .from("contest_results")
      .select(
        "track_id,student_id,rank,total_score,solved_count,wrong_attempts,final_score_at,question_breakdown",
      )
      .eq("contest_id", contestId)
      .order("rank", { ascending: true });

    if (frozenRows && frozenRows.length > 0) {
      const trackMap = new Map(trackList.map((t) => [t.id, t]));
      const partMap = new Map(participantList.map((p) => [p.student_id, p]));
      const beginner: RankedLeaderboardRow[] = [];
      const advanced: RankedLeaderboardRow[] = [];

      for (const row of frozenRows) {
        const track = trackMap.get(row.track_id);
        const participant = partMap.get(row.student_id);
        if (!track) continue;

        const trackQuestions = questionList.filter(
          (q) => q.track_id === track.id,
        );
        const maxPossibleScore = trackQuestions.reduce(
          (sum, q) => sum + Number(q.marks),
          0,
        );
        const completionSeconds =
          row.final_score_at && participant?.started_at
            ? Math.max(
                0,
                Math.round(
                  (new Date(row.final_score_at).getTime() -
                    new Date(participant.started_at).getTime()) /
                    1000,
                ),
              )
            : null;

        const mapped: RankedLeaderboardRow = {
          rank: row.rank,
          student_id: row.student_id,
          track_id: track.id,
          track_code: track.name,
          track_title: track.title,
          full_name: participant?.profiles?.full_name || "Student",
          student_number: participant?.profiles?.student_number || null,
          program: participant?.profiles?.program || "",
          academic_year: participant?.profiles?.academic_year || "",
          division: participant?.profiles?.division || null,
          total_score: row.total_score,
          max_possible_score: maxPossibleScore,
          solved_count: row.solved_count,
          total_questions: trackQuestions.length,
          wrong_attempts: row.wrong_attempts,
          final_score_at: row.final_score_at,
          completion_seconds: completionSeconds,
          submission_status: participant?.submission_status || "submitted",
          question_breakdown: Array.isArray(row.question_breakdown)
            ? (row.question_breakdown as QuestionBreakdownItem[])
            : [],
        };

        if (track.name === "beginner") beginner.push(mapped);
        else advanced.push(mapped);
      }

      payload = {
        contest,
        beginner,
        advanced,
        defaultTrack: trackList.some((t) => t.name === "beginner")
          ? "beginner"
          : "advanced",
      };
    }
  }

  if (!payload) {
    const participantIds = participantList.map((p) => p.id);
    const { data: submissions } = participantIds.length
      ? await adminDb
          .from("submissions")
          .select("participant_id,question_id,score,status,created_at")
          .in("participant_id", participantIds)
      : { data: [] };

    const computed = computeTrackLeaderboards({
      tracks: trackList,
      questions: questionList,
      participants: participantList.map((p) => ({
        id: p.id,
        student_id: p.student_id,
        track_id: p.track_id,
        started_at: p.started_at,
        expires_at: p.expires_at,
        submission_status: p.submission_status,
        full_name: p.profiles?.full_name || "Student",
        student_number: p.profiles?.student_number || null,
        program: p.profiles?.program || "",
        academic_year: p.profiles?.academic_year || "",
        division: p.profiles?.division || null,
      })),
      submissions: submissions || [],
    });

    payload = {
      contest,
      beginner: computed.beginner,
      advanced: computed.advanced,
      defaultTrack: trackList.some((t) => t.name === "beginner")
        ? "beginner"
        : "advanced",
    };
  }

  if (process.env.REDIS_URL) {
    try {
      await getRedisConnection().set(
        leaderboardCacheKey(contestId),
        JSON.stringify(payload),
        "EX",
        contest.results_frozen ? 60 : 5,
      );
    } catch {
      // Ignore Redis write error cleanly
    }
  }

  return payload;
}
