import { config } from "dotenv";
config({ path: ".env.local" });
config();

import IORedis from "ioredis";
import { Worker, type Job } from "bullmq";
import { createAdminClient } from "../src/lib/supabase/admin";
import { executeTestCase } from "../src/lib/judge0";
import {
  aggregateSubmissionVerdict,
  classifyJudge0Case,
  normalizeOutput,
  type EvaluatedTestCase,
} from "../src/lib/evaluation";
import {
  SUBMISSION_QUEUE,
  type EvaluationJobData,
  type RunSampleJobData,
} from "../src/lib/queue";
import type { SupportedLanguage } from "../src/lib/constants";

const redisUrl = process.env.REDIS_URL;
if (!redisUrl) {
  throw new Error("REDIS_URL is required to run the worker.");
}

const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
const db = createAdminClient();

const WORKER_CONCURRENCY = Math.min(
  16,
  Math.max(1, Number(process.env.WORKER_CONCURRENCY || 8)),
);

function sampleRunRedisKey(runId: string) {
  return `codearena:sample-run:${runId}`;
}

async function evaluateSubmission(submissionId: string) {
  const { data: submission, error: submissionError } = await db
    .from("submissions")
    .select(
      "id,participant_id,question_id,language,source_code,status,max_score,evaluated_at",
    )
    .eq("id", submissionId)
    .single();

  if (submissionError || !submission) {
    throw new Error("Submission record not found.");
  }

  // Idempotency: prevent a retried or duplicate job from re-scoring an evaluated submission.
  if (
    submission.evaluated_at !== null ||
    !["queued", "processing"].includes(submission.status)
  ) {
    return;
  }

  // Atomically claim the submission for processing.
  const { data: claimed } = await db
    .from("submissions")
    .update({ status: "processing" })
    .eq("id", submissionId)
    .in("status", ["queued", "processing"])
    .select("id")
    .maybeSingle();

  if (!claimed) {
    return;
  }

  const [{ data: cases, error: casesError }, { data: question }] =
    await Promise.all([
      db
        .from("test_cases")
        .select("input_data,expected_output,points,is_sample")
        .eq("question_id", submission.question_id)
        .eq("is_sample", false)
        .order("display_order"),
      db
        .from("questions")
        .select("marks,execution_time_limit,memory_limit")
        .eq("id", submission.question_id)
        .single(),
    ]);

  if (casesError || !cases || cases.length === 0 || !question) {
    throw new Error("No hidden test cases are configured for this question.");
  }

  const evaluatedCases: EvaluatedTestCase[] = [];

  for (let i = 0; i < cases.length; i++) {
    const testCase = cases[i];
    let judgeResult;
    try {
      judgeResult = await executeTestCase(
        submission.source_code,
        submission.language as SupportedLanguage,
        testCase.input_data,
        {
          executionTimeLimitMs: question.execution_time_limit,
          memoryLimitKb: question.memory_limit,
        },
      );
    } catch (error) {
      evaluatedCases.push({
        points: testCase.points,
        outcome: {
          kind: "evaluation_error",
          timeSec: 0,
          memoryKb: 0,
          summary:
            error instanceof Error
              ? error.message.slice(0, 1200)
              : "Judge0 service unavailable.",
        },
      });
      break;
    }

    const outcome = classifyJudge0Case(
      judgeResult,
      testCase.expected_output,
      question.memory_limit,
      i,
    );
    evaluatedCases.push({ points: testCase.points, outcome });

    // Stop immediately on compilation error or Judge0 internal error to save capacity.
    if (
      outcome.kind === "compile_error" ||
      outcome.kind === "evaluation_error"
    ) {
      break;
    }
  }

  const verdict = aggregateSubmissionVerdict(
    evaluatedCases,
    Number(question.marks),
    cases.length,
  );

  const { error: updateError } = await db
    .from("submissions")
    .update({
      status: verdict.status,
      score: verdict.score,
      passed_test_cases: verdict.passedTestCases,
      total_test_cases: verdict.totalTestCases,
      execution_time: verdict.executionTime,
      memory_used: verdict.memoryUsed,
      error_summary: verdict.errorSummary,
      evaluated_at: new Date().toISOString(),
    })
    .eq("id", submissionId)
    .in("status", ["queued", "processing"]);

  if (updateError) {
    throw new Error(`Could not update submission: ${updateError.message}`);
  }
}

async function runSampleCases(jobData: RunSampleJobData) {
  const key = sampleRunRedisKey(jobData.runId);
  await connection.set(
    key,
    JSON.stringify({ userId: jobData.userId, status: "processing", results: [] }),
    "EX",
    300,
  );

  const [{ data: samples, error: sampleError }, { data: question }] =
    await Promise.all([
      db
        .from("test_cases")
        .select("display_order,input_data,expected_output")
        .eq("question_id", jobData.questionId)
        .eq("is_sample", true)
        .order("display_order"),
      db
        .from("questions")
        .select("execution_time_limit,memory_limit")
        .eq("id", jobData.questionId)
        .single(),
    ]);

  if (sampleError || !question) {
    await connection.set(
      key,
      JSON.stringify({
        userId: jobData.userId,
        status: "evaluation_error",
        errorSummary: "Question configuration unavailable.",
        results: [],
      }),
      "EX",
      300,
    );
    return;
  }

  if (!samples || samples.length === 0) {
    await connection.set(
      key,
      JSON.stringify({
        userId: jobData.userId,
        status: "evaluation_error",
        errorSummary: "No public sample test cases configured for this question.",
        results: [],
      }),
      "EX",
      300,
    );
    return;
  }

  const results: {
    sampleIndex: number;
    status: string;
    passed: boolean;
    stdout: string;
    expectedOutput: string;
    error: string | null;
    timeSec: number;
    memoryKb: number;
  }[] = [];

  let overallStatus = "accepted";
  let overallError: string | null = null;

  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    let judgeResult;
    try {
      judgeResult = await executeTestCase(
        jobData.sourceCode,
        jobData.language,
        sample.input_data,
        {
          executionTimeLimitMs: question.execution_time_limit,
          memoryLimitKb: question.memory_limit,
        },
      );
    } catch (error) {
      overallStatus = "evaluation_error";
      overallError =
        error instanceof Error
          ? error.message.slice(0, 1200)
          : "Judge0 service unavailable.";
      break;
    }

    const outcome = classifyJudge0Case(
      judgeResult,
      sample.expected_output,
      question.memory_limit,
      i,
    );

    const passed = outcome.kind === "passed";
    if (!passed && overallStatus === "accepted") {
      overallStatus = outcome.kind;
    }

    results.push({
      sampleIndex: i + 1,
      status: outcome.kind,
      passed,
      stdout: normalizeOutput(judgeResult.stdout),
      expectedOutput: normalizeOutput(sample.expected_output),
      error: outcome.kind === "passed" ? null : outcome.summary,
      timeSec: outcome.timeSec,
      memoryKb: outcome.memoryKb,
    });

    if (outcome.kind === "compile_error") {
      overallStatus = "compile_error";
      overallError = outcome.summary;
      break;
    }
  }

  await connection.set(
    key,
    JSON.stringify({
      userId: jobData.userId,
      status: overallStatus,
      errorSummary: overallError,
      results,
    }),
    "EX",
    300,
  );
}

async function processJob(job: Job<EvaluationJobData>) {
  if (job.data.kind === "run_sample") {
    await runSampleCases(job.data);
    return;
  }
  await evaluateSubmission(job.data.submissionId);
}

const worker = new Worker<EvaluationJobData>(SUBMISSION_QUEUE, processJob, {
  connection,
  concurrency: WORKER_CONCURRENCY,
});

worker.on("completed", (job) => {
  console.log(`Processed job ${job.id} (${job.name})`);
});

worker.on("failed", async (job, error) => {
  console.error(`Job ${job?.id} failed:`, error.message);
  if (!job) return;

  if (job.data.kind === "run_sample") {
    await connection.set(
      sampleRunRedisKey(job.data.runId),
      JSON.stringify({
        userId: job.data.userId,
        status: "evaluation_error",
        errorSummary: error.message.slice(0, 1200),
        results: [],
      }),
      "EX",
      300,
    );
    return;
  }

  const attempts = Number(job.opts.attempts || 1);
  if (job.data.submissionId && job.attemptsMade >= attempts) {
    await db
      .from("submissions")
      .update({
        status: "evaluation_error",
        error_summary: error.message.slice(0, 1200),
        evaluated_at: new Date().toISOString(),
      })
      .eq("id", job.data.submissionId)
      .in("status", ["queued", "processing"]);
  }
});

async function shutdown(signal: string) {
  console.log(`Received ${signal}; shutting down evaluation worker...`);
  await worker.close();
  await connection.quit();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

console.log(
  `Judge0 worker listening on queue "${SUBMISSION_QUEUE}" (concurrency=${WORKER_CONCURRENCY})`,
);
