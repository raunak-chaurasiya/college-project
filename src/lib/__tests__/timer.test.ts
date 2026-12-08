import assert from "node:assert/strict";
import {
  calculateParticipantExpiry,
  getServerRemainingMs,
  validateActiveAttempt,
} from "@/lib/timer";

const start = new Date("2026-12-12T04:30:00.000Z");

// 1. Standard 60-minute expiry when contest end_at is null
const expiry60 = calculateParticipantExpiry(start, 60, null);
assert.equal(expiry60.toISOString(), "2026-12-12T05:30:00.000Z");

// 2. Clamped to earlier contest end_at window
const clamped = calculateParticipantExpiry(start, 60, "2026-12-12T05:00:00.000Z");
assert.equal(clamped.toISOString(), "2026-12-12T05:00:00.000Z");

// 3. Remaining ms never goes negative
assert.equal(
  getServerRemainingMs("2026-12-12T05:00:00.000Z", new Date("2026-12-12T04:45:00.000Z").getTime()),
  15 * 60_000,
);
assert.equal(
  getServerRemainingMs("2026-12-12T05:00:00.000Z", new Date("2026-12-12T05:05:00.000Z").getTime()),
  0,
);

// 4. Server-side submission window validation
assert.deepEqual(
  validateActiveAttempt(
    { started_at: null, expires_at: null },
    { status: "live", end_at: null },
    start.getTime(),
  ),
  { ok: false, status: 409, error: "Start the contest before submitting." },
);

assert.deepEqual(
  validateActiveAttempt(
    { started_at: start.toISOString(), expires_at: "2026-12-12T05:30:00.000Z" },
    { status: "live", end_at: "2026-12-12T06:00:00.000Z" },
    new Date("2026-12-12T05:10:00.000Z").getTime(),
  ),
  { ok: true },
);

assert.deepEqual(
  validateActiveAttempt(
    { started_at: start.toISOString(), expires_at: "2026-12-12T05:30:00.000Z" },
    { status: "live", end_at: "2026-12-12T06:00:00.000Z" },
    new Date("2026-12-12T05:30:00.000Z").getTime(),
  ),
  { ok: false, status: 409, error: "Your contest time has expired." },
);

console.log("timer.test.ts: all assertions passed");
