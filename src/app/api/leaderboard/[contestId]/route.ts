import { NextResponse } from "next/server";
import { getApiUser, isAdmin } from "@/lib/auth";
import { loadContestLeaderboards } from "@/lib/leaderboard-server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidUuid } from "@/lib/validation";
import type { TrackName } from "@/types/database";

export async function GET(
  _request: Request,
  context: { params: Promise<{ contestId: string }> },
) {
  const user = await getApiUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const { contestId } = await context.params;
  if (!isValidUuid(contestId)) {
    return NextResponse.json({ error: "Invalid contest ID." }, { status: 400 });
  }
  const db = createAdminClient();
  const admin = await isAdmin(user.id);

  const { data: myRegistration } = await db
    .from("contest_participants")
    .select("id,track_id,tracks(name)")
    .eq("contest_id", contestId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (!admin && !myRegistration) {
    return NextResponse.json(
      { error: "Join this contest to view its leaderboard." },
      { status: 403 },
    );
  }

  const payload = await loadContestLeaderboards(db, contestId);
  if (!payload) {
    return NextResponse.json({ error: "Contest not found." }, { status: 404 });
  }

  const sanitizeRows = (rows: typeof payload.beginner) =>
    rows.map((row) => ({
      rank: row.rank,
      is_me: row.student_id === user.id,
      track_code: row.track_code,
      track_name: row.track_title,
      full_name: row.full_name,
      program: row.program,
      academic_year: row.academic_year,
      total_score: row.total_score,
      max_possible_score: row.max_possible_score,
      solved_count: row.solved_count,
      total_questions: row.total_questions,
      wrong_attempts: row.wrong_attempts,
      final_score_at: row.final_score_at,
      completion_seconds: row.completion_seconds,
      submission_status: row.submission_status,
      // Include detailed breakdown only for the logged-in student's own row (or admins).
      question_breakdown:
        admin || row.student_id === user.id ? row.question_breakdown : [],
    }));

  const beginner = sanitizeRows(payload.beginner);
  const advanced = sanitizeRows(payload.advanced);
  const myRow =
    [...beginner, ...advanced].find((row) => row.is_me) || null;
  const defaultTrack: TrackName =
    myRegistration?.tracks?.name || payload.defaultTrack;

  return NextResponse.json(
    {
      contest: payload.contest,
      beginner,
      advanced,
      myRow,
      defaultTrack,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
