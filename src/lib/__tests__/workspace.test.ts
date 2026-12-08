import assert from "node:assert/strict";
import {
  getDraftStorageKey,
  LANGUAGE_TEMPLATES,
} from "@/features/workspace/language-templates";
import { formatRemainingClock } from "@/features/workspace/server-countdown";
import { LANGUAGES } from "@/lib/constants";
import { validateActiveAttempt } from "@/lib/timer";

// 1. All 4 supported languages have non-empty starter templates
for (const lang of LANGUAGES) {
  assert.ok(LANGUAGE_TEMPLATES[lang].trim().length > 10, `Missing template for ${lang}`);
}

// 2. Draft storage keys isolate user, contest, question, and language
assert.equal(
  getDraftStorageKey("u1", "c1", "q1", "C++"),
  "codearena:draft:v1:u1:c1:q1:C++",
);

// 3. Countdown formatting
assert.equal(formatRemainingClock(3600 * 1000), "01:00:00");
assert.equal(formatRemainingClock(299 * 1000), "00:04:59");
assert.equal(formatRemainingClock(-500), "00:00:00");

// 4. Submitted attempts reject further code submissions
assert.deepEqual(
  validateActiveAttempt(
    {
      started_at: "2026-12-12T04:30:00.000Z",
      expires_at: "2026-12-12T05:30:00.000Z",
      submission_status: "submitted",
    },
    { status: "live", end_at: null },
    new Date("2026-12-12T04:40:00.000Z").getTime(),
  ),
  {
    ok: false,
    status: 409,
    error: "You have already finished and submitted this contest attempt.",
  },
);

console.log("workspace.test.ts: all assertions passed");
