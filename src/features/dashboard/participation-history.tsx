import Link from "next/link";
import { Calendar, History } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { DashboardContest } from "@/features/dashboard/dashboard-data";

function formatWindow(startAt: string | null, endAt: string | null): string {
  if (!startAt) return "Schedule to be announced";
  const startText = new Date(startAt).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
  if (!endAt) return `Starts ${startText}`;
  const endText = new Date(endAt).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${startText} – ${endText}`;
}

export function ParticipationHistory({
  upcomingContests,
  pastContests,
}: {
  upcomingContests: DashboardContest[];
  pastContests: DashboardContest[];
}) {
  return (
    <div className="space-y-10">
      {/* Upcoming Contests */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-accent">Schedule</p>
            <h2 className="font-display text-xl font-medium tracking-tight text-foreground">
              Upcoming contests
            </h2>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {upcomingContests.length} scheduled
          </span>
        </div>

        {upcomingContests.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No upcoming scheduled contests"
            description="Scheduled ITronix rounds and their opening timestamps will appear here once published by faculty."
          />
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {upcomingContests.map((contest) => (
              <div
                key={contest.id}
                className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="warning">Scheduled</Badge>
                    <span className="font-mono text-xs text-muted-foreground">
                      {contest.duration_minutes} minutes
                    </span>
                  </div>
                  <h3 className="font-display text-base font-medium text-foreground">
                    {contest.title}
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    {contest.description || "College coding competition"}
                  </p>
                </div>
                <p className="font-mono text-xs text-foreground">
                  {formatWindow(contest.start_at, contest.end_at)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Previous Participation & Scores */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-accent">History</p>
            <h2 className="font-display text-xl font-medium tracking-tight text-foreground">
              Previous participation &amp; scores
            </h2>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {pastContests.length} recorded
          </span>
        </div>

        {pastContests.length === 0 ? (
          <EmptyState
            icon={History}
            title="No completed participation yet"
            description="Once you finish a timed contest attempt, your selected track, submission count, and evaluated scores will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 font-mono text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Contest</th>
                  <th className="px-4 py-3 font-medium">Track</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Questions</th>
                  <th className="px-4 py-3 font-medium">Score</th>
                  <th className="px-4 py-3 font-medium text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pastContests.map((contest) => {
                  const p = contest.participation!;
                  return (
                    <tr key={contest.id}>
                      <td className="px-4 py-3.5 font-medium text-foreground">
                        {contest.title}
                      </td>
                      <td className="px-4 py-3.5 text-muted-foreground">
                        {p.track_title || "Track"}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant="outline">
                          {p.submission_status.replaceAll("_", " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-muted-foreground">
                        {p.questions_attempted} attempted · {p.submission_count}{" "}
                        submissions
                      </td>
                      <td className="px-4 py-3.5 font-mono font-medium tabular-nums text-foreground">
                        {p.best_score} pts
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/leaderboard/${contest.id}`}>
                            Leaderboard
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
