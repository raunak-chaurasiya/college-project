import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidUuid, joinSchema } from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ contestId: string }> },
) {
  const { contestId } = await context.params;
  if (!isValidUuid(contestId)) {
    return NextResponse.json({ error: "Invalid contest ID." }, { status: 400 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const parsed = joinSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Choose a valid competition track." },
      { status: 400 },
    );
  }

  const adminDb = createAdminClient();
  const [{ data: contest }, { data: track }, { data: current }] =
    await Promise.all([
      adminDb
        .from("contests")
        .select("id,status,registration_open,start_at,end_at")
        .eq("id", contestId)
        .single(),
      adminDb
        .from("tracks")
        .select("id")
        .eq("contest_id", contestId)
        .eq("name", parsed.data.trackName)
        .single(),
      adminDb
        .from("contest_participants")
        .select("id,started_at")
        .eq("contest_id", contestId)
        .eq("student_id", user.id)
        .maybeSingle(),
    ]);

  if (!contest || !track) {
    return NextResponse.json(
      { error: "Contest or track not found." },
      { status: 404 },
    );
  }
  if (contest.status !== "live") {
    return NextResponse.json(
      { error: "This contest is not open for registration." },
      { status: 409 },
    );
  }
  if (!contest.registration_open && !current) {
    return NextResponse.json(
      { error: "Registrations for this contest have been closed by the administrator." },
      { status: 409 },
    );
  }
  const nowMs = Date.now();
  if (contest.end_at && nowMs > new Date(contest.end_at).getTime()) {
    return NextResponse.json(
      { error: "This contest has ended." },
      { status: 409 },
    );
  }
  if (current?.started_at) {
    return NextResponse.json(
      { error: "Your track is locked because you have already started." },
      { status: 409 },
    );
  }

  const { error } = await adminDb.from("contest_participants").upsert(
    { contest_id: contestId, student_id: user.id, track_id: track.id },
    { onConflict: "contest_id,student_id" },
  );
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ success: true });
}
