import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ContestStatus,
  Database,
  ParticipantSubmissionStatus,
  ProfileRole,
  TrackName,
} from "@/types/database";

export type DashboardProfile = {
  id: string;
  full_name: string;
  student_number: string | null;
  email: string;
  program: string;
  academic_year: string;
  division: string | null;
  role: ProfileRole;
};

export type DashboardTrack = {
  id: string;
  name: TrackName;
  title: string;
  description: string;
};

export type DashboardParticipation = {
  id: string;
  track_id: string;
  track_name: TrackName | null;
  track_title: string | null;
  registered_at: string;
  started_at: string | null;
  expires_at: string | null;
  submission_status: ParticipantSubmissionStatus;
  best_score: number;
  submission_count: number;
  questions_attempted: number;
};

export type DashboardContest = {
  id: string;
  title: string;
  slug: string;
  description: string;
  start_at: string | null;
  end_at: string | null;
  duration_minutes: number;
  status: ContestStatus;
  tracks: DashboardTrack[];
  participation: DashboardParticipation | null;
};

export type StudentDashboardData = {
  profile: DashboardProfile;
  liveContests: DashboardContest[];
  upcomingContests: DashboardContest[];
  pastContests: DashboardContest[];
  serverNowIso: string;
};

export function summarizeParticipantSubmissions(
  submissions: {
    participant_id: string;
    question_id: string;
    score: number;
  }[],
): Map<
  string,
  { bestScore: number; submissionCount: number; questionsAttempted: number }
> {
  const perParticipant = new Map<
    string,
    {
      bestByQuestion: Map<string, number>;
      submissionCount: number;
    }
  >();

  for (const row of submissions) {
    let entry = perParticipant.get(row.participant_id);
    if (!entry) {
      entry = { bestByQuestion: new Map(), submissionCount: 0 };
      perParticipant.set(row.participant_id, entry);
    }
    entry.submissionCount += 1;
    const prevBest = entry.bestByQuestion.get(row.question_id);
    if (prevBest === undefined || row.score > prevBest) {
      entry.bestByQuestion.set(row.question_id, row.score);
    }
  }

  const result = new Map<
    string,
    { bestScore: number; submissionCount: number; questionsAttempted: number }
  >();

  for (const [participantId, entry] of perParticipant.entries()) {
    let bestScore = 0;
    for (const val of entry.bestByQuestion.values()) {
      bestScore += val;
    }
    result.set(participantId, {
      bestScore,
      submissionCount: entry.submissionCount,
      questionsAttempted: entry.bestByQuestion.size,
    });
  }

  return result;
}

export async function getStudentDashboardData(
  supabase: SupabaseClient<Database>,
  userId: string,
  fallbackEmail?: string,
): Promise<StudentDashboardData> {
  const serverNow = new Date();
  const serverNowMs = serverNow.getTime();

  const [{ data: profileRow }, { data: contestRows }, { data: participantRows }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id,full_name,student_number,email,program,academic_year,division,role",
        )
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("contests")
        .select(
          "id,title,slug,description,start_at,end_at,duration_minutes,status,created_at",
        )
        .neq("status", "draft")
        .order("created_at", { ascending: false }),
      supabase
        .from("contest_participants")
        .select(
          "id,contest_id,track_id,registered_at,started_at,expires_at,submission_status",
        )
        .eq("student_id", userId),
    ]);

  const contestIds = (contestRows || []).map((c) => c.id);
  const participantIds = (participantRows || []).map((p) => p.id);

  const [{ data: trackRows }, { data: submissionRows }] = await Promise.all([
    contestIds.length > 0
      ? supabase
          .from("tracks")
          .select("id,contest_id,name,title,description")
          .in("contest_id", contestIds)
          .order("name", { ascending: false }) // beginner before advanced alphabetically? 'b' > 'a', so sort explicitly below
      : Promise.resolve({ data: [] }),
    participantIds.length > 0
      ? supabase
          .from("submissions")
          .select("participant_id,question_id,score")
          .in("participant_id", participantIds)
      : Promise.resolve({ data: [] }),
  ]);

  const tracksByContest = new Map<string, DashboardTrack[]>();
  for (const track of trackRows || []) {
    const list = tracksByContest.get(track.contest_id) || [];
    list.push({
      id: track.id,
      name: track.name,
      title: track.title,
      description: track.description,
    });
    tracksByContest.set(track.contest_id, list);
  }
  for (const list of tracksByContest.values()) {
    list.sort((a, b) => (a.name === "beginner" ? -1 : b.name === "beginner" ? 1 : 0));
  }

  const submissionSummary = summarizeParticipantSubmissions(
    submissionRows || [],
  );

  const participantByContest = new Map<string, DashboardParticipation>();
  for (const p of participantRows || []) {
    const tracks = tracksByContest.get(p.contest_id) || [];
    const matchedTrack = tracks.find((t) => t.id === p.track_id) || null;
    const stats = submissionSummary.get(p.id) || {
      bestScore: 0,
      submissionCount: 0,
      questionsAttempted: 0,
    };
    participantByContest.set(p.contest_id, {
      id: p.id,
      track_id: p.track_id,
      track_name: matchedTrack?.name ?? null,
      track_title: matchedTrack?.title ?? null,
      registered_at: p.registered_at,
      started_at: p.started_at,
      expires_at: p.expires_at,
      submission_status: p.submission_status,
      best_score: stats.bestScore,
      submission_count: stats.submissionCount,
      questions_attempted: stats.questionsAttempted,
    });
  }

  const contests: DashboardContest[] = (contestRows || []).map((contest) => ({
    id: contest.id,
    title: contest.title,
    slug: contest.slug,
    description: contest.description,
    start_at: contest.start_at,
    end_at: contest.end_at,
    duration_minutes: contest.duration_minutes,
    status: contest.status,
    tracks: tracksByContest.get(contest.id) || [],
    participation: participantByContest.get(contest.id) || null,
  }));

  const liveContests: DashboardContest[] = [];
  const upcomingContests: DashboardContest[] = [];
  const pastContests: DashboardContest[] = [];

  for (const contest of contests) {
    const contestEndedByTime = Boolean(
      contest.end_at && new Date(contest.end_at).getTime() <= serverNowMs,
    );
    const attemptExpired = Boolean(
      contest.participation?.expires_at &&
        new Date(contest.participation.expires_at).getTime() <= serverNowMs,
    );

    if (contest.status === "ended" || contestEndedByTime) {
      if (contest.participation) {
        pastContests.push(contest);
      }
      continue;
    }

    if (contest.status === "scheduled") {
      upcomingContests.push(contest);
      continue;
    }

    if (contest.status === "live") {
      liveContests.push(contest);
      if (attemptExpired && contest.participation) {
        pastContests.push(contest);
      }
    }
  }

  const profile: DashboardProfile = profileRow ?? {
    id: userId,
    full_name: "Student",
    student_number: null,
    email: fallbackEmail || "",
    program: "Other",
    academic_year: "FY",
    division: null,
    role: "student",
  };

  return {
    profile,
    liveContests,
    upcomingContests,
    pastContests,
    serverNowIso: serverNow.toISOString(),
  };
}
