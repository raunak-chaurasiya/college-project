import { Queue } from "bullmq";
import IORedis from "ioredis";
import type { SupportedLanguage } from "@/lib/constants";

export const SUBMISSION_QUEUE = "coding-submission-evaluation";
export const EVALUATE_SUBMISSION_JOB = "evaluate-submission";
export const RUN_SAMPLE_JOB = "run-sample";

export type EvaluateSubmissionJobData = {
  kind?: "submit";
  submissionId: string;
};

export type RunSampleJobData = {
  kind: "run_sample";
  runId: string;
  userId: string;
  questionId: string;
  language: SupportedLanguage;
  sourceCode: string;
};

export type EvaluationJobData = EvaluateSubmissionJobData | RunSampleJobData;

let redis: IORedis | null = null;
let queue: Queue<EvaluationJobData> | null = null;

export function getRedisConnection(): IORedis {
  if (redis) return redis;
  const url = process.env.REDIS_URL;
  if (!url) {
    throw new Error("REDIS_URL is not configured.");
  }
  redis = new IORedis(url, {
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: false,
  });
  return redis;
}

export function getSubmissionQueue(): Queue<EvaluationJobData> {
  if (queue) return queue;
  queue = new Queue<EvaluationJobData>(SUBMISSION_QUEUE, {
    connection: getRedisConnection(),
  });
  return queue;
}
