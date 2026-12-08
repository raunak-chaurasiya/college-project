import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { EVALUATE_SUBMISSION_JOB, getSubmissionQueue } from "@/lib/queue";
import { checkSlidingWindowLimit } from "@/lib/rate-limit";
import { validateActiveAttempt } from "@/lib/timer";
import { submissionSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const url = new URL(request.url);
  const contestId = url.searchParams.get("contestId");
  const questionId = url.searchParams.get("questionId");
  if (!contestId || !questionId) {
    return NextResponse.json(
      { error: "contestId and questionId are required." },
      { status: 400 },
    );
  }

  const db = createAdminClient();
  const { data: participant } = await db
    .from("contest_participants")
    .select("id")
    .eq("contest_id", contestId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (!participant) {
    return NextResponse.json({ submissions: [] });
  }

  const { data, error } = await db
    .from("submissions")
    .select(
      "id,language,status,score,max_score,passed_test_cases,total_test_cases,execution_time,memory_used,error_summary,created_at,evaluated_at",
    )
    .eq("participant_id", participant.id)
    .eq("question_id", questionId)
    .order("created_at", { ascending: false })
    .limit(10);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { submissions: data || [] },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please log in before submitting." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid submission payload." },
      { status: 400 },
    );
  }

  const parsed = submissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid submission. Check language and source code size." },
      { status: 400 },
    );
  }

  const { contestId, questionId, language, sourceCode } = parsed.data;

  // Fast Redis sliding-window guard (before DB load under burst)
  const rate = await checkSlidingWindowLimit(
    `rate:submit:${user.id}`,
    10,
    60,
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error:
          "Submission rate limit reached. Please wait a minute before trying again.",
      },
      { status: 429 },
    );
  }

  const db = createAdminClient();
  const [{ data: participant }, { data: question }, { data: contest }] =
    await Promise.all([
      db
        .from("contest_participants")
        .select("id,started_at,expires_at,track_id,submission_status")
        .eq("contest_id", contestId)
        .eq("student_id", user.id)
        .maybeSingle(),
      db
        .from("questions")
        .select("id,track_id,marks")
        .eq("id", questionId)
        .maybeSingle(),
      db
        .from("contests")
        .select("status,end_at")
        .eq("id", contestId)
        .maybeSingle(),
    ]);

  const attemptCheck = validateActiveAttempt(participant, contest, Date.now());
  if (!attemptCheck.ok) {
    return NextResponse.json(
      { error: attemptCheck.error },
      { status: attemptCheck.status },
    );
  }

  if (!participant || !question || question.track_id !== participant.track_id) {
    return NextResponse.json(
      { error: "This question does not belong to your selected track." },
      { status: 403 },
    );
  }

  // DB-backed rate limit & active queue depth check per participant
  const minuteAgo = new Date(Date.now() - 60_000).toISOString();
  const [{ count: recentSubmissions }, { count: inFlightCount }, { count: hiddenCount }] =
    await Promise.all([
      db
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("participant_id", participant.id)
        .gte("created_at", minuteAgo),
      db
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("participant_id", participant.id)
        .in("status", ["queued", "processing"]),
      db
        .from("test_cases")
        .select("id", { count: "exact", head: true })
        .eq("question_id", questionId)
        .eq("is_sample", false),
    ]);

  if ((recentSubmissions || 0) >= 10) {
    return NextResponse.json(
      {
        error:
          "Submission limit reached. Please wait a minute before trying again.",
      },
      { status: 429 },
    );
  }

  if ((inFlightCount || 0) >= 3) {
    return NextResponse.json(
      {
        error:
          "You already have submissions evaluating. Please wait for them to finish.",
      },
      { status: 429 },
    );
  }

  const { data: row, error } = await db
    .from("submissions")
    .insert({
      participant_id: participant.id,
      question_id: questionId,
      language,
      source_code: sourceCode,
      status: "queued",
      score: 0,
      max_score: question.marks,
      passed_test_cases: 0,
      total_test_cases: hiddenCount || 0,
    })
    .select("id")
    .single();

  if (error || !row) {
    return NextResponse.json(
      { error: error?.message || "Could not save submission." },
      { status: 500 },
    );
  }

  try {
    const queue = getSubmissionQueue();
    await queue.add(
      EVALUATE_SUBMISSION_JOB,
      { kind: "submit", submissionId: row.id },
      {
        jobId: row.id,
        priority: 5,
        attempts: 2,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 1000,
        removeOnFail: 2000,
      },
    );
  } catch {
    await db
      .from("submissions")
      .update({
        status: "evaluation_error",
        error_summary:
          "Evaluation queue is unavailable. Please inform the event administrator.",
        evaluated_at: new Date().toISOString(),
      })
      .eq("id", row.id);
    return NextResponse.json(
      {
        error:
          "Submission was saved, but the evaluation queue is unavailable. Please contact the administrator.",
      },
      { status: 503 },
    );
  }

  return NextResponse.json(
    { submissionId: row.id, status: "queued" },
    { status: 202 },
  );
}
