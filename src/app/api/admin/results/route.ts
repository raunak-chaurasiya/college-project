import { NextResponse } from "next/server";
import { z } from "zod";
import { recordAdminAudit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import {
  invalidateLeaderboardCache,
  loadContestLeaderboards,
} from "@/lib/leaderboard-server";
import { isValidUuid } from "@/lib/validation";

const freezeActionSchema = z.object({
  contest_id: z.string().uuid(),
  action: z.enum(["freeze", "unfreeze"]),
});

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { adminDb } = auth;

  const url = new URL(request.url);
  const contestId = url.searchParams.get("contestId");
  if (!contestId || !isValidUuid(contestId)) {
    return NextResponse.json(
      { error: "Valid contestId is required." },
      { status: 400 },
    );
  }

  const payload = await loadContestLeaderboards(adminDb, contestId, {
    skipCache: true,
  });
  if (!payload) {
    return NextResponse.json({ error: "Contest not found." }, { status: 404 });
  }

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user, adminDb } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = freezeActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid freeze action." },
      { status: 400 },
    );
  }

  const { contest_id, action } = parsed.data;

  if (action === "unfreeze") {
    await adminDb
      .from("contest_results")
      .delete()
      .eq("contest_id", contest_id);

    const { error } = await adminDb
      .from("contests")
      .update({
        results_frozen: false,
        results_frozen_at: null,
        results_frozen_by: null,
      })
      .eq("id", contest_id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await recordAdminAudit(adminDb, {
      adminId: user.id,
      action: "results.unfreeze",
      entityType: "contest",
      entityId: contest_id,
      details: {},
    });

    await invalidateLeaderboardCache(contest_id);
    const refreshed = await loadContestLeaderboards(adminDb, contest_id, {
      skipCache: true,
    });
    return NextResponse.json(refreshed);
  }

  // Freeze: first ensure live calculation by temporarily reading un-frozen standings,
  // snapshot into contest_results, and mark contest results_frozen = true.
  await adminDb
    .from("contests")
    .update({ results_frozen: false })
    .eq("id", contest_id);

  const liveData = await loadContestLeaderboards(adminDb, contest_id, {
    skipCache: true,
  });
  if (!liveData) {
    return NextResponse.json({ error: "Contest not found." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  const allRows = [...liveData.beginner, ...liveData.advanced];

  await adminDb
    .from("contest_results")
    .delete()
    .eq("contest_id", contest_id);

  if (allRows.length > 0) {
    const { error: insertError } = await adminDb
      .from("contest_results")
      .insert(
        allRows.map((row) => ({
          contest_id,
          track_id: row.track_id,
          student_id: row.student_id,
          rank: row.rank,
          total_score: row.total_score,
          solved_count: row.solved_count,
          wrong_attempts: row.wrong_attempts,
          final_score_at: row.final_score_at,
          question_breakdown: row.question_breakdown,
          frozen_at: nowIso,
        })),
      );

    if (insertError) {
      return NextResponse.json(
        { error: insertError.message },
        { status: 500 },
      );
    }
  }

  const { error: freezeError } = await adminDb
    .from("contests")
    .update({
      results_frozen: true,
      results_frozen_at: nowIso,
      results_frozen_by: user.id,
    })
    .eq("id", contest_id);

  if (freezeError) {
    return NextResponse.json({ error: freezeError.message }, { status: 500 });
  }

  await recordAdminAudit(adminDb, {
    adminId: user.id,
    action: "results.freeze",
    entityType: "contest",
    entityId: contest_id,
    details: {
      beginner_count: liveData.beginner.length,
      advanced_count: liveData.advanced.length,
    },
  });

  await invalidateLeaderboardCache(contest_id);
  const frozen = await loadContestLeaderboards(adminDb, contest_id, {
    skipCache: true,
  });
  return NextResponse.json(frozen);
}
