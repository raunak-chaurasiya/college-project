import type { SubmissionStatus, TrackName } from "@/types/database";

export type LeaderboardTrackInput = {
  id: string;
  name: TrackName;
  title: string;
};

export type LeaderboardQuestionInput = {
  id: string;
  track_id: string;
  title: string;
  marks: number;
  display_order: number;
};

export type LeaderboardParticipantInput = {
  id: string;
  student_id: string;
  track_id: string;
  started_at: string | null;
  expires_at: string | null;
  submission_status: string;
  full_name: string;
  student_number: string | null;
  program: string;
  academic_year: string;
  division: string | null;
};

export type LeaderboardSubmissionInput = {
  participant_id: string;
  question_id: string;
  score: number;
  status: SubmissionStatus;
  created_at: string;
};

export type QuestionBreakdownItem = {
  question_id: string;
  display_order: number;
  title: string;
  max_marks: number;
  best_score: number;
  solved: boolean;
  attempts: number;
  latest_status: SubmissionStatus | "not_attempted";
};

export type RankedLeaderboardRow = {
  rank: number;
  student_id: string;
  track_id: string;
  track_code: TrackName;
  track_title: string;
  full_name: string;
  student_number: string | null;
  program: string;
  academic_year: string;
  division: string | null;
  total_score: number;
  max_possible_score: number;
  solved_count: number;
  total_questions: number;
  wrong_attempts: number;
  final_score_at: string | null;
  completion_seconds: number | null;
  submission_status: string;
  question_breakdown: QuestionBreakdownItem[];
};

const EVALUATED_STATUSES = new Set<string>([
  "accepted",
  "partial",
  "wrong_answer",
  "compile_error",
  "runtime_error",
  "time_limit_exceeded",
  "memory_limit_exceeded",
]);

/**
 * Pure, track-isolated scoring and ranking engine.
 *
 * Scoring:
 * - Each question keeps ONLY the best valid score across attempts (capped at question.marks).
 * - Repeated submissions never sum together.
 *
 * Tie-breaking order within each track:
 * 1. Highest total_score
 * 2. Highest solved_count (questions achieving full marks)
 * 3. Earliest final_score_at (timestamp when final total_score was first reached)
 * 4. Fewer wrong_attempts (evaluated submissions not marked accepted)
 * 5. Deterministic student_id ordering
 */
export function computeTrackLeaderboards(params: {
  tracks: LeaderboardTrackInput[];
  questions: LeaderboardQuestionInput[];
  participants: LeaderboardParticipantInput[];
  submissions: LeaderboardSubmissionInput[];
}): {
  beginner: RankedLeaderboardRow[];
  advanced: RankedLeaderboardRow[];
} {
  const trackById = new Map(params.tracks.map((t) => [t.id, t]));
  const questionsByTrack = new Map<string, LeaderboardQuestionInput[]>();
  for (const q of params.questions) {
    const list = questionsByTrack.get(q.track_id) || [];
    list.push(q);
    questionsByTrack.set(q.track_id, list);
  }
  for (const list of questionsByTrack.values()) {
    list.sort((a, b) => a.display_order - b.display_order);
  }

  const subsByParticipant = new Map<string, LeaderboardSubmissionInput[]>();
  for (const s of params.submissions) {
    if (!EVALUATED_STATUSES.has(s.status)) continue;
    const list = subsByParticipant.get(s.participant_id) || [];
    list.push(s);
    subsByParticipant.set(s.participant_id, list);
  }

  const beginnerRows: RankedLeaderboardRow[] = [];
  const advancedRows: RankedLeaderboardRow[] = [];

  for (const p of params.participants) {
    const track = trackById.get(p.track_id);
    if (!track) continue;

    const trackQuestions = questionsByTrack.get(track.id) || [];
    const maxPossibleScore = trackQuestions.reduce(
      (sum, q) => sum + Number(q.marks),
      0,
    );
    const pSubs = [...(subsByParticipant.get(p.id) || [])].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );

    let totalScore = 0;
    let solvedCount = 0;
    let wrongAttempts = 0;
    let finalScoreAtMs: number | null = null;

    const breakdown: QuestionBreakdownItem[] = [];

    for (const q of trackQuestions) {
      const qSubs = pSubs.filter((s) => s.question_id === q.id);
      let bestScore = 0;
      let bestAchievedAtMs: number | null = null;
      let latestStatus: SubmissionStatus | "not_attempted" = "not_attempted";

      for (const s of qSubs) {
        const capped = Math.min(q.marks, Math.max(0, Number(s.score || 0)));
        const createdMs = new Date(s.created_at).getTime();
        latestStatus = s.status;

        if (s.status !== "accepted") {
          wrongAttempts += 1;
        }

        if (capped > bestScore) {
          bestScore = capped;
          bestAchievedAtMs = createdMs;
        } else if (
          capped > 0 &&
          capped === bestScore &&
          bestAchievedAtMs !== null &&
          createdMs < bestAchievedAtMs
        ) {
          bestAchievedAtMs = createdMs;
        }
      }

      const solved = q.marks > 0 && bestScore >= q.marks;
      totalScore += bestScore;
      if (solved) solvedCount += 1;
      if (bestAchievedAtMs !== null) {
        finalScoreAtMs =
          finalScoreAtMs === null
            ? bestAchievedAtMs
            : Math.max(finalScoreAtMs, bestAchievedAtMs);
      }

      breakdown.push({
        question_id: q.id,
        display_order: q.display_order,
        title: q.title,
        max_marks: q.marks,
        best_score: bestScore,
        solved,
        attempts: qSubs.length,
        latest_status: latestStatus,
      });
    }

    const finalScoreAt =
      finalScoreAtMs !== null ? new Date(finalScoreAtMs).toISOString() : null;
    const completionSeconds =
      finalScoreAtMs !== null && p.started_at
        ? Math.max(
            0,
            Math.round(
              (finalScoreAtMs - new Date(p.started_at).getTime()) / 1000,
            ),
          )
        : null;

    const row: RankedLeaderboardRow = {
      rank: 0,
      student_id: p.student_id,
      track_id: track.id,
      track_code: track.name,
      track_title: track.title,
      full_name: p.full_name,
      student_number: p.student_number,
      program: p.program,
      academic_year: p.academic_year,
      division: p.division,
      total_score: totalScore,
      max_possible_score: maxPossibleScore,
      solved_count: solvedCount,
      total_questions: trackQuestions.length,
      wrong_attempts: wrongAttempts,
      final_score_at: finalScoreAt,
      completion_seconds: completionSeconds,
      submission_status: p.submission_status,
      question_breakdown: breakdown,
    };

    if (track.name === "beginner") beginnerRows.push(row);
    else advancedRows.push(row);
  }

  const sortAndRank = (list: RankedLeaderboardRow[]) => {
    list.sort((a, b) => {
      if (b.total_score !== a.total_score) return b.total_score - a.total_score;
      if (b.solved_count !== a.solved_count)
        return b.solved_count - a.solved_count;

      const aTime = a.final_score_at
        ? new Date(a.final_score_at).getTime()
        : Number.POSITIVE_INFINITY;
      const bTime = b.final_score_at
        ? new Date(b.final_score_at).getTime()
        : Number.POSITIVE_INFINITY;
      if (aTime !== bTime) return aTime - bTime;

      if (a.wrong_attempts !== b.wrong_attempts)
        return a.wrong_attempts - b.wrong_attempts;

      return a.student_id.localeCompare(b.student_id);
    });

    list.forEach((row, index) => {
      row.rank = index + 1;
    });
  };

  sortAndRank(beginnerRows);
  sortAndRank(advancedRows);

  return { beginner: beginnerRows, advanced: advancedRows };
}
