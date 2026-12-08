import assert from "node:assert/strict";
import { aggregateSubmissionVerdict } from "@/lib/evaluation";
import { computeTrackLeaderboards } from "@/lib/leaderboard";

// Controlled in-memory simulation for 500 participants (250 Beginner, 250 Advanced)
// without contacting any external Judge0 or database endpoint.
const tracks = [
  { id: "t-beg", name: "beginner" as const, title: "Beginner Track" },
  { id: "t-adv", name: "advanced" as const, title: "Advanced Track" },
];

const questions = [
  { id: "qb1", track_id: "t-beg", title: "Q1", marks: 10, display_order: 1 },
  { id: "qb2", track_id: "t-beg", title: "Q2", marks: 20, display_order: 2 },
  { id: "qa1", track_id: "t-adv", title: "Q1", marks: 25, display_order: 1 },
  { id: "qa2", track_id: "t-adv", title: "Q2", marks: 35, display_order: 2 },
];

const participants = Array.from({ length: 500 }, (_, i) => {
  const isBeginner = i % 2 === 0;
  return {
    id: `p-${i}`,
    student_id: `s-${i}`,
    track_id: isBeginner ? "t-beg" : "t-adv",
    started_at: "2026-12-12T04:30:00.000Z",
    expires_at: "2026-12-12T05:30:00.000Z",
    submission_status: "submitted",
    full_name: `Student ${i}`,
    student_number: `PRN-${1000 + i}`,
    program: i % 4 === 0 ? "B.Com" : i % 4 === 1 ? "BCA" : "BSc Computer Science",
    academic_year: i % 3 === 0 ? "FY" : i % 3 === 1 ? "SY" : "TY",
    division: "A",
  };
});

const submissions = [];
for (let i = 0; i < 500; i++) {
  const isBeginner = i % 2 === 0;
  const q1 = isBeginner ? "qb1" : "qa1";
  const q2 = isBeginner ? "qb2" : "qa2";
  const m1 = isBeginner ? 10 : 25;
  const m2 = isBeginner ? 20 : 35;

  // Simulate 3 submissions per student (1500 total)
  submissions.push({
    participant_id: `p-${i}`,
    question_id: q1,
    score: (i % 5) === 0 ? 0 : m1,
    status: (i % 5) === 0 ? ("wrong_answer" as const) : ("accepted" as const),
    created_at: new Date(Date.UTC(2026, 11, 12, 4, 31, i % 60)).toISOString(),
  });
  submissions.push({
    participant_id: `p-${i}`,
    question_id: q1,
    score: m1,
    status: "accepted" as const,
    created_at: new Date(Date.UTC(2026, 11, 12, 4, 35, i % 60)).toISOString(),
  });
  submissions.push({
    participant_id: `p-${i}`,
    question_id: q2,
    score: i % 3 === 0 ? m2 : Math.floor(m2 / 2),
    status: i % 3 === 0 ? ("accepted" as const) : ("partial" as const),
    created_at: new Date(Date.UTC(2026, 11, 12, 4, 45, i % 60)).toISOString(),
  });
}

const t0 = performance.now();
const result = computeTrackLeaderboards({
  tracks,
  questions,
  participants,
  submissions,
});
const elapsedMs = performance.now() - t0;

assert.equal(result.beginner.length, 250);
assert.equal(result.advanced.length, 250);
assert.equal(result.beginner[0].rank, 1);
assert.equal(result.beginner[249].rank, 250);
assert.equal(result.advanced[0].rank, 1);
assert.equal(result.advanced[249].rank, 250);

// Verify aggregation performance for 500 verdict evaluations
const t1 = performance.now();
for (let i = 0; i < 500; i++) {
  const verdict = aggregateSubmissionVerdict(
    [
      { points: 1, outcome: { kind: "passed", timeSec: 0.02, memoryKb: 2048 } },
      { points: 1, outcome: { kind: "passed", timeSec: 0.03, memoryKb: 2048 } },
    ],
    20,
    2,
  );
  assert.equal(verdict.status, "accepted");
}
const evalMs = performance.now() - t1;

console.log(
  `load-simulation.test.ts: 500 participants / 1500 submissions ranked in ${elapsedMs.toFixed(1)}ms; 500 verdicts aggregated in ${evalMs.toFixed(1)}ms`,
);
