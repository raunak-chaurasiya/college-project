import assert from "node:assert/strict";
import { computeTrackLeaderboards } from "@/lib/leaderboard";

const tracks = [
  { id: "t-beg", name: "beginner" as const, title: "Beginner Track" },
  { id: "t-adv", name: "advanced" as const, title: "Advanced Track" },
];

const questions = [
  { id: "qb1", track_id: "t-beg", title: "Sum", marks: 10, display_order: 1 },
  { id: "qb2", track_id: "t-beg", title: "Count", marks: 20, display_order: 2 },
  { id: "qa1", track_id: "t-adv", title: "Subarray", marks: 30, display_order: 1 },
];

const participants = [
  // Beginner students testing repeated submissions, partial score, and tie-breakers
  {
    id: "p1",
    student_id: "s1",
    track_id: "t-beg",
    started_at: "2026-12-12T04:30:00Z",
    expires_at: "2026-12-12T05:30:00Z",
    submission_status: "submitted",
    full_name: "Aarav (Early Clean)",
    student_number: "BCA01",
    program: "BCA",
    academic_year: "FY",
    division: "A",
  },
  {
    id: "p2",
    student_id: "s2",
    track_id: "t-beg",
    started_at: "2026-12-12T04:30:00Z",
    expires_at: "2026-12-12T05:30:00Z",
    submission_status: "submitted",
    full_name: "Bhavna (Same Score, More Wrong)",
    student_number: "COM02",
    program: "B.Com",
    academic_year: "SY",
    division: "B",
  },
  {
    id: "p3",
    student_id: "s3",
    track_id: "t-beg",
    started_at: "2026-12-12T04:30:00Z",
    expires_at: "2026-12-12T05:30:00Z",
    submission_status: "submitted",
    full_name: "Chirag (Partial Only)",
    student_number: "IT03",
    program: "BSc IT",
    academic_year: "FY",
    division: "A",
  },
  // Advanced track student (must stay isolated from Beginner leaderboard)
  {
    id: "p4",
    student_id: "s4",
    track_id: "t-adv",
    started_at: "2026-12-12T04:30:00Z",
    expires_at: "2026-12-12T05:30:00Z",
    submission_status: "submitted",
    full_name: "Diya (Advanced)",
    student_number: "CS04",
    program: "BSc Computer Science",
    academic_year: "FY",
    division: "A",
  },
];

const submissions = [
  // Aarav: repeated accepted on qb1 (must keep 10, NOT 20!), partial 10 on qb2 -> total 20, solved 1, wrong 1, final at 04:40
  {
    participant_id: "p1",
    question_id: "qb1",
    score: 10,
    status: "accepted" as const,
    created_at: "2026-12-12T04:35:00Z",
  },
  {
    participant_id: "p1",
    question_id: "qb1",
    score: 10,
    status: "accepted" as const,
    created_at: "2026-12-12T04:36:00Z",
  },
  {
    participant_id: "p1",
    question_id: "qb2",
    score: 10,
    status: "partial" as const,
    created_at: "2026-12-12T04:40:00Z",
  },
  // Bhavna: same total 20 (10 on qb1 + 10 partial on qb2), same final timestamp 04:40, but 2 wrong_answer tries -> ranks #2 below Aarav
  {
    participant_id: "p2",
    question_id: "qb1",
    score: 0,
    status: "wrong_answer" as const,
    created_at: "2026-12-12T04:32:00Z",
  },
  {
    participant_id: "p2",
    question_id: "qb1",
    score: 10,
    status: "accepted" as const,
    created_at: "2026-12-12T04:34:00Z",
  },
  {
    participant_id: "p2",
    question_id: "qb2",
    score: 10,
    status: "partial" as const,
    created_at: "2026-12-12T04:40:00Z",
  },
  // Chirag: 20 partial? Wait: 10 + 10 partial = 20 with 0 solved? Actually qb1 max=10 (solved if 10), qb2 max=20 -> give Chirag 15 partial on qb2 -> total 15, 0 solved
  {
    participant_id: "p3",
    question_id: "qb2",
    score: 15,
    status: "partial" as const,
    created_at: "2026-12-12T04:33:00Z",
  },
  // Diya in Advanced: 30 on qa1 (plus capped check: if score 50 were passed, caps at 30)
  {
    participant_id: "p4",
    question_id: "qa1",
    score: 50,
    status: "accepted" as const,
    created_at: "2026-12-12T04:45:00Z",
  },
];

const { beginner, advanced } = computeTrackLeaderboards({
  tracks,
  questions,
  participants,
  submissions,
});

// Separate track leaderboards
assert.equal(beginner.length, 3);
assert.equal(advanced.length, 1);

// Beginner ranking order & tie-breaker verification
assert.equal(beginner[0].student_id, "s1");
assert.equal(beginner[0].rank, 1);
assert.equal(beginner[0].total_score, 20); // Repeated submission on qb1 was NOT added!
assert.equal(beginner[0].solved_count, 1);
assert.equal(beginner[0].wrong_attempts, 1);

assert.equal(beginner[1].student_id, "s2");
assert.equal(beginner[1].rank, 2);
assert.equal(beginner[1].total_score, 20);
assert.equal(beginner[1].wrong_attempts, 2);

assert.equal(beginner[2].student_id, "s3");
assert.equal(beginner[2].rank, 3);
assert.equal(beginner[2].total_score, 15);
assert.equal(beginner[2].solved_count, 0);

// Advanced score capped to question.marks (30)
assert.equal(advanced[0].student_id, "s4");
assert.equal(advanced[0].rank, 1);
assert.equal(advanced[0].total_score, 30);
assert.equal(advanced[0].solved_count, 1);
assert.equal(advanced[0].completion_seconds, 15 * 60);

console.log("leaderboard.test.ts: all assertions passed");
