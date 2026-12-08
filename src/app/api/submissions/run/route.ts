import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getRedisConnection,
  getSubmissionQueue,
  RUN_SAMPLE_JOB,
} from "@/lib/queue";
import { checkSlidingWindowLimit } from "@/lib/rate-limit";
import { validateActiveAttempt } from "@/lib/timer";
import { submissionSchema } from "@/lib/validation";

export const runtime = "nodejs";

export function sampleRunRedisKey(runId: string) {
  return `codearena:sample-run:${runId}`;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please log in before running code." },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = submissionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input. Check language and source code size." },
      { status: 400 },
    );
  }

  const { contestId, questionId, language, sourceCode } = parsed.data;

  const rate = await checkSlidingWindowLimit(`rate:run:${user.id}`, 15, 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Sample run rate limit reached. Please wait briefly." },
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
        .select("id,track_id")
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

  const runId = randomUUID();
  try {
    const redis = getRedisConnection();
    const queue = getSubmissionQueue();

    await redis.set(
      sampleRunRedisKey(runId),
      JSON.stringify({ userId: user.id, status: "queued", results: [] }),
      "EX",
      300,
    );

    await queue.add(
      RUN_SAMPLE_JOB,
      {
        kind: "run_sample",
        runId,
        userId: user.id,
        questionId,
        language,
        sourceCode,
      },
      {
        jobId: `run-${runId}`,
        priority: 1,
        attempts: 1,
        removeOnComplete: 500,
        removeOnFail: 500,
      },
    );
  } catch {
    return NextResponse.json(
      {
        error:
          "Sample execution queue is unavailable. Check Redis and Judge0 worker status.",
      },
      { status: 503 },
    );
  }

  return NextResponse.json({ runId, status: "queued" }, { status: 202 });
}
