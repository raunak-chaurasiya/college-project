import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { startContestAttemptServer } from "@/lib/timer";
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
  const result = await startContestAttemptServer(db, contestId, user.id);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    success: true,
    startedAt: result.startedAt,
    expiresAt: result.expiresAt,
    submissionStatus: result.submissionStatus,
  });
}
