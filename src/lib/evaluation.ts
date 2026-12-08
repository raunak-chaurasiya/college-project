import type { SubmissionStatus } from "@/types/database";

export type Judge0CasePayload = {
  stdout?: string | null;
  stderr?: string | null;
  compile_output?: string | null;
  message?: string | null;
  time?: string | null;
  memory?: number | null;
  status?: { id: number; description?: string };
};

export type CaseOutcome =
  | { kind: "passed"; timeSec: number; memoryKb: number }
  | { kind: "wrong_answer"; timeSec: number; memoryKb: number; summary: string }
  | { kind: "compile_error"; timeSec: number; memoryKb: number; summary: string }
  | { kind: "time_limit_exceeded"; timeSec: number; memoryKb: number; summary: string }
  | { kind: "memory_limit_exceeded"; timeSec: number; memoryKb: number; summary: string }
  | { kind: "runtime_error"; timeSec: number; memoryKb: number; summary: string }
  | { kind: "evaluation_error"; timeSec: number; memoryKb: number; summary: string };

/**
 * Normalizes line endings and trailing whitespace per line while preserving
 * internal spacing and line structure.
 */
export function normalizeOutput(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/\r\n/g, "\n")
    .trim()
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n");
}

function sanitizeText(raw: string | null | undefined, fallback: string): string {
  const cleaned = (raw ?? "").trim();
  return (cleaned || fallback).slice(0, 1200);
}

/**
 * Classifies a single Judge0 execution result against expected output and
 * configured memory limit. Never includes expected output in error summaries.
 */
export function classifyJudge0Case(
  result: Judge0CasePayload,
  expectedOutput: string,
  memoryLimitKb: number,
  caseIndex: number,
): CaseOutcome {
  const statusId = Number(result.status?.id ?? 0);
  const timeSec = Number(result.time || 0);
  const memoryKb = Number(result.memory || 0);
  const desc = result.status?.description || "";

  if (statusId === 6) {
    return {
      kind: "compile_error",
      timeSec,
      memoryKb,
      summary: sanitizeText(
        result.compile_output || result.stderr || result.message,
        "Compilation failed.",
      ),
    };
  }

  if (statusId === 13) {
    return {
      kind: "evaluation_error",
      timeSec,
      memoryKb,
      summary: sanitizeText(
        result.message || desc,
        "Judge0 internal execution error.",
      ),
    };
  }

  if (statusId === 5) {
    return {
      kind: "time_limit_exceeded",
      timeSec,
      memoryKb,
      summary: `Test case #${caseIndex + 1}: Time limit exceeded.`,
    };
  }

  const exceededMemory =
    memoryKb > memoryLimitKb ||
    /memory limit/i.test(result.message || "") ||
    /memory limit/i.test(desc);

  if (exceededMemory) {
    return {
      kind: "memory_limit_exceeded",
      timeSec,
      memoryKb,
      summary: `Test case #${caseIndex + 1}: Memory limit exceeded.`,
    };
  }

  if (statusId !== 3) {
    const detail = sanitizeText(
      result.stderr || result.message || desc,
      "Runtime error.",
    );
    return {
      kind: "runtime_error",
      timeSec,
      memoryKb,
      summary: `Test case #${caseIndex + 1}: ${detail}`,
    };
  }

  if (normalizeOutput(result.stdout) === normalizeOutput(expectedOutput)) {
    return { kind: "passed", timeSec, memoryKb };
  }

  return {
    kind: "wrong_answer",
    timeSec,
    memoryKb,
    summary: `Test case #${caseIndex + 1}: Output did not match expected output.`,
  };
}

export type EvaluatedTestCase = {
  points: number;
  outcome: CaseOutcome;
};

export type AggregatedVerdict = {
  status: SubmissionStatus;
  score: number;
  passedTestCases: number;
  totalTestCases: number;
  executionTime: number;
  memoryUsed: number;
  errorSummary: string | null;
};

/**
 * Aggregates outcomes across all hidden test cases into a deterministic
 * submission status and proportional score.
 */
export function aggregateSubmissionVerdict(
  cases: EvaluatedTestCase[],
  questionMarks: number,
  totalTestCases: number,
): AggregatedVerdict {
  let passedCount = 0;
  let totalWeight = 0;
  let passedWeight = 0;
  let totalTime = 0;
  let maxMemory = 0;
  let firstError: string | null = null;
  let firstNonWaFailure: SubmissionStatus | null = null;
  let sawEvalError = false;
  let sawCompileError = false;

  for (const item of cases) {
    const weight = Math.max(0, Number(item.points ?? 1));
    totalWeight += weight;
    totalTime += item.outcome.timeSec;
    maxMemory = Math.max(maxMemory, item.outcome.memoryKb);

    if (item.outcome.kind === "passed") {
      passedCount += 1;
      passedWeight += weight;
      continue;
    }

    if (item.outcome.kind === "compile_error") {
      sawCompileError = true;
      firstError = firstError ?? item.outcome.summary;
      continue;
    }

    if (item.outcome.kind === "evaluation_error") {
      sawEvalError = true;
      firstError = firstError ?? item.outcome.summary;
      continue;
    }

    if (!firstError) {
      firstError = item.outcome.summary;
    }
    if (!firstNonWaFailure && item.outcome.kind !== "wrong_answer") {
      firstNonWaFailure = item.outcome.kind;
    }
  }

  if (sawCompileError) {
    return {
      status: "compile_error",
      score: 0,
      passedTestCases: 0,
      totalTestCases,
      executionTime: Number(totalTime.toFixed(4)),
      memoryUsed: maxMemory,
      errorSummary: firstError,
    };
  }

  if (sawEvalError) {
    return {
      status: "evaluation_error",
      score: 0,
      passedTestCases: passedCount,
      totalTestCases,
      executionTime: Number(totalTime.toFixed(4)),
      memoryUsed: maxMemory,
      errorSummary: firstError,
    };
  }

  const allPassed = passedCount === totalTestCases && totalTestCases > 0;
  const rawScore =
    totalWeight > 0
      ? Math.round((questionMarks * passedWeight) / totalWeight)
      : allPassed
        ? questionMarks
        : 0;

  // Ensure partial passes never equal full questionMarks when a test failed.
  const score = allPassed
    ? questionMarks
    : Math.min(rawScore, Math.max(0, questionMarks - 1));

  let status: SubmissionStatus;
  if (allPassed) {
    status = "accepted";
  } else if (passedCount > 0 && score > 0) {
    status = "partial";
  } else {
    status = firstNonWaFailure ?? "wrong_answer";
  }

  return {
    status,
    score,
    passedTestCases: passedCount,
    totalTestCases,
    executionTime: Number(totalTime.toFixed(4)),
    memoryUsed: maxMemory,
    errorSummary: allPassed ? null : firstError,
  };
}
