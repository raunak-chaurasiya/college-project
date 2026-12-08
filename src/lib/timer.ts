import type { SupabaseClient } from "@supabase/supabase-js";
import type { ContestStatus, Database, ParticipantSubmissionStatus } from "@/types/database";

export type StartAttemptSuccess = {
  ok: true;
  participantId: string;
  startedAt: string;
  expiresAt: string;
  submissionStatus: ParticipantSubmissionStatus;
  alreadyStarted: boolean;
};

export type StartAttemptFailure = {
  ok: false;
  status: number;
  error: string;
};

export type StartAttemptResult = StartAttemptSuccess | StartAttemptFailure;

const RPC_ERROR_MAP: Record<string, { status: number; message: string }> = {
  CONTEST_NOT_FOUND: { status: 404, error: "Contest not found." } as never,
  CONTEST_NOT_LIVE: { status: 409, message: "Contest is not live." },
  CONTEST_NOT_STARTED: { status: 409, message: "The contest has not started yet." },
  CONTEST_ENDED: { status: 409, message: "The contest has ended." },
  PARTICIPANT_NOT_FOUND: { status: 409, message: "Join a track before starting." },
};

const ERROR_MESSAGES: Record<string, { status: number; message: string }> = {
  CONTEST_NOT_FOUND: { status: 404, message: "Contest not found." },
  CONTEST_NOT_LIVE: { status: 409, message: "Contest is not live." },
  CONTEST_NOT_STARTED: { status: 409, message: "The contest has not started yet." },
  CONTEST_ENDED: { status: 409, message: "The contest has ended." },
  PARTICIPANT_NOT_FOUND: { status: 409, message: "Join a track before starting." },
};

void RPC_ERROR_MAP;

/**
 * Computes the server-authoritative expiration timestamp for a participant attempt,
 * clamped to the contest's global end_at window if present.
 */
export function calculateParticipantExpiry(
  startedAt: Date,
  durationMinutes: number,
  contestEndAt: string | null,
): Date {
  const rawExpiryMs = startedAt.getTime() + durationMinutes * 60_000;
  if (!contestEndAt) return new Date(rawExpiryMs);
  const contestEndMs = new Date(contestEndAt).getTime();
  return new Date(Math.min(rawExpiryMs, contestEndMs));
}

/**
 * Computes remaining milliseconds strictly against a server-provided timestamp.
 */
export function getServerRemainingMs(
  expiresAt: string | null,
  serverNowMs = Date.now(),
): number {
  if (!expiresAt) return 0;
  return Math.max(0, new Date(expiresAt).getTime() - serverNowMs);
}

/**
 * Starts (or idempotently resumes) a participant's 60-minute contest attempt
 * using the PostgreSQL clock_timestamp() inside start_contest_attempt().
 */
export async function startContestAttemptServer(
  adminDb: SupabaseClient<Database>,
  contestId: string,
  studentId: string,
): Promise<StartAttemptResult> {
  const { data, error } = await adminDb.rpc("start_contest_attempt", {
    p_contest_id: contestId,
    p_student_id: studentId,
  });

  if (error) {
    for (const [code, mapped] of Object.entries(ERROR_MESSAGES)) {
      if (error.message.includes(code)) {
        return { ok: false, status: mapped.status, error: mapped.message };
      }
    }
    return { ok: false, status: 400, error: error.message };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    return { ok: false, status: 500, error: "Unable to start contest attempt." };
  }

  return {
    ok: true,
    participantId: row.participant_id,
    startedAt: row.started_at,
    expiresAt: row.expires_at,
    submissionStatus: row.submission_status,
    alreadyStarted: row.already_started,
  };
}

/**
 * Server-side gate before accepting any code submission.
 */
export function validateActiveAttempt(
  participant: {
    started_at: string | null;
    expires_at: string | null;
    submission_status?: ParticipantSubmissionStatus;
  } | null,
  contest: { status: ContestStatus; end_at: string | null } | null,
  serverNowMs: number,
): { ok: true } | { ok: false; status: number; error: string } {
  if (!participant?.started_at || !participant.expires_at) {
    return { ok: false, status: 409, error: "Start the contest before submitting." };
  }
  if (participant.submission_status === "submitted") {
    return {
      ok: false,
      status: 409,
      error: "You have already finished and submitted this contest attempt.",
    };
  }
  if (
    !contest ||
    contest.status !== "live" ||
    (contest.end_at && new Date(contest.end_at).getTime() <= serverNowMs)
  ) {
    return { ok: false, status: 409, error: "The competition has closed." };
  }
  if (new Date(participant.expires_at).getTime() <= serverNowMs) {
    return { ok: false, status: 409, error: "Your contest time has expired." };
  }
  return { ok: true };
}
