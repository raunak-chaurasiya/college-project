import assert from "node:assert/strict";
import {
  contestSchema,
  contestUpdateSchema,
  questionSchema,
  questionUpdateSchema,
} from "@/lib/validation";

const contestId = "11111111-1111-4111-8111-111111111111";
const questionId = "22222222-2222-4222-8222-222222222222";

// 1. Valid contest creation defaults to 60 minutes & validates start/end ordering
const validContest = contestSchema.safeParse({
  title: "ITronix 2026 Finals",
  slug: "itronix-2026-finals",
  description: "College coding finals",
  start_at: "2026-12-12T04:30:00.000Z",
  end_at: "2026-12-12T06:30:00.000Z",
  registration_open: true,
  enabled_tracks: ["beginner", "advanced"],
});
assert.equal(validContest.success, true);
if (validContest.success) {
  assert.equal(validContest.data.duration_minutes, 60);
}

const invalidWindow = contestUpdateSchema.safeParse({
  contest_id: contestId,
  title: "ITronix 2026 Finals",
  slug: "itronix-2026-finals",
  start_at: "2026-12-12T06:30:00.000Z",
  end_at: "2026-12-12T04:30:00.000Z",
});
assert.equal(invalidWindow.success, false);

// 2. Question creation requires both sample and hidden scoring cases + valid limits
const demoQuestion = questionSchema.safeParse({
  contest_id: contestId,
  track_name: "beginner",
  title: "Count Even Numbers",
  statement: "Read N integers and print how many of them are even.",
  difficulty: "easy",
  marks: 20,
  execution_time_limit: 2000,
  memory_limit: 256000,
  input_format: "N followed by N integers.",
  output_format: "Single integer count.",
  constraints: "1 <= N <= 1000",
  test_cases: [
    { input_data: "4\n1 2 3 4\n", expected_output: "2\n", is_sample: true, points: 0 },
    { input_data: "3\n1 3 5\n", expected_output: "0\n", is_sample: false, points: 2 },
  ],
});
assert.equal(demoQuestion.success, true);

// Reject question missing hidden test cases
const missingHidden = questionSchema.safeParse({
  contest_id: contestId,
  track_name: "advanced",
  title: "No Hidden Cases",
  statement: "Read N integers and print their sum.",
  difficulty: "medium",
  marks: 30,
  test_cases: [
    { input_data: "2\n1 2\n", expected_output: "3\n", is_sample: true, points: 0 },
    { input_data: "2\n3 4\n", expected_output: "7\n", is_sample: true, points: 0 },
  ],
});
assert.equal(missingHidden.success, false);

// Question update schema accepts track reassignment between beginner and advanced
const reassigned = questionUpdateSchema.safeParse({
  question_id: questionId,
  contest_id: contestId,
  track_name: "advanced",
  title: "Count Even Numbers",
  statement: "Read N integers and print how many of them are even.",
  difficulty: "medium",
  marks: 25,
  execution_time_limit: 3000,
  memory_limit: 256000,
  test_cases: [
    { input_data: "4\n1 2 3 4\n", expected_output: "2\n", is_sample: true, points: 0 },
    { input_data: "3\n2 4 6\n", expected_output: "3\n", is_sample: false, points: 2 },
  ],
});
assert.equal(reassigned.success, true);

console.log("admin-validation.test.ts: all assertions passed");
