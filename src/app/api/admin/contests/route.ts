import { NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { contestSchema, contestUpdateSchema } from "@/lib/validation";

const TRACK_DEFAULTS = {
  beginner: {
    title: "Beginner Track",
    description:
      "Simple input/output and beginner-friendly logic-to-code problems.",
  },
  advanced: {
    title: "Advanced Track",
    description:
      "Algorithmic problem solving, arrays, strings, and structured challenges.",
  },
} as const;

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { adminDb } = auth;

  const [{ data: contests, error }, { data: tracks }, { data: participants }] =
    await Promise.all([
      adminDb
        .from("contests")
        .select(
          "id,title,slug,description,start_at,end_at,duration_minutes,status,registration_open,results_frozen,results_frozen_at,is_common_final_round,created_at",
        )
        .order("created_at", { ascending: false }),
      adminDb.from("tracks").select("id,contest_id,name,title,description"),
      adminDb.from("contest_participants").select("contest_id,started_at"),
    ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const enriched = (contests || []).map((contest) => {
    const contestTracks = (tracks || []).filter(
      (t) => t.contest_id === contest.id,
    );
    const contestParticipants = (participants || []).filter(
      (p) => p.contest_id === contest.id,
    );
    return {
      ...contest,
      tracks: contestTracks,
      participant_count: contestParticipants.length,
      started_count: contestParticipants.filter((p) => Boolean(p.started_at))
        .length,
    };
  });

  return NextResponse.json(
    { contests: enriched },
    { headers: { "Cache-Control": "no-store" } },
  );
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

  const parsed = contestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid contest details." },
      { status: 400 },
    );
  }

  const { enabled_tracks, ...contestData } = parsed.data;
  const { data, error } = await adminDb
    .from("contests")
    .insert({
      ...contestData,
      created_by: user.id,
    })
    .select(
      "id,title,slug,description,start_at,end_at,duration_minutes,status,registration_open,results_frozen,results_frozen_at,is_common_final_round,created_at",
    )
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || "Could not create contest." },
      { status: 400 },
    );
  }

  await adminDb.from("tracks").insert(
    enabled_tracks.map((name) => ({
      contest_id: data.id,
      name,
      title: TRACK_DEFAULTS[name].title,
      description: TRACK_DEFAULTS[name].description,
    })),
  );

  await recordAdminAudit(adminDb, {
    adminId: user.id,
    action: "contest.create",
    entityType: "contest",
    entityId: data.id,
    details: {
      title: data.title,
      status: data.status,
      duration_minutes: data.duration_minutes,
      enabled_tracks,
    },
  });

  return NextResponse.json({ contest: data }, { status: 201 });
}

export async function PATCH(request: Request) {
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

  const parsed = contestUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid contest update." },
      { status: 400 },
    );
  }

  const { contest_id, enabled_tracks, ...updates } = parsed.data;

  const { data: updated, error } = await adminDb
    .from("contests")
    .update(updates)
    .eq("id", contest_id)
    .select(
      "id,title,slug,description,start_at,end_at,duration_minutes,status,registration_open,results_frozen,results_frozen_at,is_common_final_round,created_at",
    )
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message || "Could not update contest." },
      { status: 400 },
    );
  }

  // Ensure enabled tracks exist; only remove unselected tracks if they have no participants.
  const { data: existingTracks } = await adminDb
    .from("tracks")
    .select("id,name")
    .eq("contest_id", contest_id);

  const existingNames = new Set((existingTracks || []).map((t) => t.name));
  const missingTracks = enabled_tracks.filter((name) => !existingNames.has(name));

  if (missingTracks.length > 0) {
    await adminDb.from("tracks").insert(
      missingTracks.map((name) => ({
        contest_id,
        name,
        title: TRACK_DEFAULTS[name].title,
        description: TRACK_DEFAULTS[name].description,
      })),
    );
  }

  const toRemove = (existingTracks || []).filter(
    (t) => !enabled_tracks.includes(t.name),
  );
  for (const track of toRemove) {
    const { count } = await adminDb
      .from("contest_participants")
      .select("id", { count: "exact", head: true })
      .eq("track_id", track.id);
    if ((count || 0) === 0) {
      await adminDb.from("tracks").delete().eq("id", track.id);
    }
  }

  await recordAdminAudit(adminDb, {
    adminId: user.id,
    action: "contest.update",
    entityType: "contest",
    entityId: contest_id,
    details: {
      title: updated.title,
      status: updated.status,
      registration_open: updated.registration_open,
      duration_minutes: updated.duration_minutes,
      enabled_tracks,
    },
  });

  return NextResponse.json({ contest: updated });
}
