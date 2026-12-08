import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getServerRemainingMs } from "@/lib/timer";
import { isValidUuid } from "@/lib/validation";

export async function GET(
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
  const [{ data: participant }, { data: contest }] = await Promise.all([
    db
      .from("contest_participants")
      .select("id,started_at,expires_at,submission_status")
      .eq("contest_id", contestId)
      .eq("student_id", user.id)
      .maybeSingle(),
    db
      .from("contests")
      .select("status,end_at")
      .eq("id", contestId)
      .maybeSingle(),
  ]);

  if (!participant) {
    return NextResponse.json(
      { error: "Participant registration not found." },
      { status: 404 },
    );
  }

  const serverNow = new Date();
  const serverNowMs = serverNow.getTime();
  const remainingMs = getServerRemainingMs(participant.expires_at, serverNowMs);
  const contestEnded = Boolean(
    !contest ||
      contest.status !== "live" ||
      (contest.end_at && new Date(contest.end_at).getTime() <= serverNowMs),
  );
  const expired =
    Boolean(participant.started_at) && (remainingMs <= 0 || contestEnded);

  return NextResponse.json(
    {
      serverNowIso: serverNow.toISOString(),
      startedAt: participant.started_at,
      expiresAt: participant.expires_at,
      submissionStatus: participant.submission_status,
      remainingMs,
      expired,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
