import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerRemainingMs } from "@/lib/timer";
import { isValidUuid } from "@/lib/validation";

export async function POST(
  _request: Request,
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

  const db = createAdminClient();
  const { data: participant, error: fetchError } = await db
    .from("contest_participants")
    .select("id,started_at,expires_at,submission_status")
    .eq("contest_id", contestId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (fetchError || !participant) {
    return NextResponse.json(
      { error: "Join this contest before finishing." },
      { status: 404 },
    );
  }

  if (!participant.started_at) {
    return NextResponse.json(
      { error: "Contest attempt has not been started yet." },
      { status: 409 },
    );
  }

  if (participant.submission_status === "submitted") {
    return NextResponse.json({
      success: true,
      submissionStatus: "submitted",
    });
  }

  const remainingMs = getServerRemainingMs(participant.expires_at, Date.now());
  const nextStatus = remainingMs <= 0 ? "expired" : "submitted";

  const { error: updateError } = await db
    .from("contest_participants")
    .update({ submission_status: nextStatus })
    .eq("id", participant.id);

  if (updateError) {
    return NextResponse.json(
      { error: "Unable to finalize contest attempt." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    success: true,
    submissionStatus: nextStatus,
  });
}
