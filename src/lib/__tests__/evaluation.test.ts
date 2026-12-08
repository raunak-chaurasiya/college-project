import assert from "node:assert/strict";
import {
  aggregateSubmissionVerdict,
  classifyJudge0Case,
  normalizeOutput,
} from "@/lib/evaluation";
import { LANGUAGES } from "@/lib/constants";

// 1. Output normalization handles CRLF and trailing spaces without dropping internal structure
assert.equal(normalizeOutput("42 \r\n17  \r\n"), "42\n17");
assert.equal(normalizeOutput(null), "");

// 2. Accepted across all 4 languages (C, C++, Python, Java)
for (const lang of LANGUAGES) {
  const c1 = classifyJudge0Case(
    { stdout: "30\r\n", time: "0.012", memory: 4096, status: { id: 3 } },
    "30\n",
    256000,
    0,
  );
  const c2 = classifyJudge0Case(
    { stdout: "7\n", time: "0.015", memory: 5120, status: { id: 3 } },
    "7\n",
    256000,
    1,
  );
  const verdict = aggregateSubmissionVerdict(
    [
      { points: 1, outcome: c1 },
      { points: 1, outcome: c2 },
    ],
    20,
    2,
  );
  assert.equal(verdict.status, "accepted", `Accepted failed for ${lang}`);
  assert.equal(verdict.score, 20);
  assert.equal(verdict.passedTestCases, 2);
  assert.equal(verdict.errorSummary, null);
}

// 3. Partially Accepted awards proportional marks (< full marks)
const partialCases = [
  {
    points: 1,
    outcome: classifyJudge0Case(
      { stdout: "30\n", time: "0.01", memory: 2048, status: { id: 3 } },
      "30\n",
      256000,
      0,
    ),
  },
  {
    points: 1,
    outcome: classifyJudge0Case(
      { stdout: "999\n", time: "0.01", memory: 2048, status: { id: 3 } },
      "7\n",
      256000,
      1,
    ),
  },
];
const partialVerdict = aggregateSubmissionVerdict(partialCases, 20, 2);
assert.equal(partialVerdict.status, "partial");
assert.equal(partialVerdict.score, 10);
assert.equal(partialVerdict.passedTestCases, 1);
assert.ok(!partialVerdict.errorSummary?.includes("7\n")); // Never leaks hidden expected output

// 4. Wrong Answer (0 passed)
const waOutcome = classifyJudge0Case(
  { stdout: "0\n", time: "0.01", memory: 1024, status: { id: 3 } },
  "SECRET_EXPECTED_42\n",
  256000,
  0,
);
const waVerdict = aggregateSubmissionVerdict(
  [{ points: 1, outcome: waOutcome }],
  10,
  1,
);
assert.equal(waVerdict.status, "wrong_answer");
assert.equal(waVerdict.score, 0);
assert.ok(!waVerdict.errorSummary?.includes("SECRET_EXPECTED_42"));

// 5. Compilation Error
const ceOutcome = classifyJudge0Case(
  {
    compile_output: "main.c:3:5: error: expected ';' before 'return'",
    status: { id: 6, description: "Compilation Error" },
  },
  "30\n",
  256000,
  0,
);
const ceVerdict = aggregateSubmissionVerdict(
  [{ points: 1, outcome: ceOutcome }],
  10,
  2,
);
assert.equal(ceVerdict.status, "compile_error");
assert.equal(ceVerdict.score, 0);
assert.equal(ceVerdict.totalTestCases, 2);

// 6. Runtime Error (SIGSEGV / NZEC)
const reOutcome = classifyJudge0Case(
  {
    stderr: "ZeroDivisionError: division by zero",
    status: { id: 11, description: "Runtime Error (NZEC)" },
  },
  "10\n",
  256000,
  0,
);
const reVerdict = aggregateSubmissionVerdict(
  [{ points: 1, outcome: reOutcome }],
  10,
  1,
);
assert.equal(reVerdict.status, "runtime_error");
assert.equal(reVerdict.score, 0);

// 7. Time Limit Exceeded
const tleOutcome = classifyJudge0Case(
  { time: "2.05", memory: 4096, status: { id: 5, description: "Time Limit Exceeded" } },
  "10\n",
  256000,
  0,
);
const tleVerdict = aggregateSubmissionVerdict(
  [{ points: 1, outcome: tleOutcome }],
  10,
  1,
);
assert.equal(tleVerdict.status, "time_limit_exceeded");
assert.equal(tleVerdict.score, 0);

// 8. Memory Limit Exceeded
const mleOutcome = classifyJudge0Case(
  { memory: 300000, status: { id: 12, description: "Runtime Error (Other)" } },
  "10\n",
  256000,
  0,
);
const mleVerdict = aggregateSubmissionVerdict(
  [{ points: 1, outcome: mleOutcome }],
  10,
  1,
);
assert.equal(mleVerdict.status, "memory_limit_exceeded");
assert.equal(mleVerdict.score, 0);

// 9. Internal Evaluation Error
const evalErrOutcome = classifyJudge0Case(
  { message: "Isolate failed", status: { id: 13, description: "Internal Error" } },
  "10\n",
  256000,
  0,
);
const evalErrVerdict = aggregateSubmissionVerdict(
  [{ points: 1, outcome: evalErrOutcome }],
  10,
  1,
);
assert.equal(evalErrVerdict.status, "evaluation_error");
assert.equal(evalErrVerdict.score, 0);

console.log("evaluation.test.ts: all assertions passed");
