import assert from "node:assert/strict";
import { summarizeParticipantSubmissions } from "@/features/dashboard/dashboard-data";
import { joinSchema } from "@/lib/validation";

// 1. Track selection validation: beginner & advanced supported, invalid rejected
assert.equal(joinSchema.safeParse({ trackName: "beginner" }).success, true);
assert.equal(joinSchema.safeParse({ trackName: "advanced" }).success, true);
assert.equal(joinSchema.safeParse({ trackName: "intermediate" }).success, false);

// 2. Real submission aggregation keeps best score per question
const summary = summarizeParticipantSubmissions([
  { participant_id: "p1", question_id: "q1", score: 10 },
  { participant_id: "p1", question_id: "q1", score: 5 },
  { participant_id: "p1", question_id: "q2", score: 20 },
  { participant_id: "p2", question_id: "q1", score: 0 },
]);

assert.deepEqual(summary.get("p1"), {
  bestScore: 30,
  submissionCount: 3,
  questionsAttempted: 2,
});

assert.deepEqual(summary.get("p2"), {
  bestScore: 0,
  submissionCount: 1,
  questionsAttempted: 1,
});

assert.equal(summary.get("missing"), undefined);

console.log("dashboard-data.test.ts: all assertions passed");
