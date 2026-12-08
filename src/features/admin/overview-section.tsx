"use client";

import { useState } from "react";
import { Lock, Unlock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type {
  AdminContest,
  AdminQuestion,
  AdminSubmission,
} from "@/features/admin/admin-types";

export function OverviewSection({
  contest,
  questions,
  submissions,
  onContestUpdated,
  onNavigate,
}: {
  contest: AdminContest | null;
  questions: AdminQuestion[];
  submissions: AdminSubmission[];
  onContestUpdated: () => Promise<void>;
  onNavigate: (
    tab: "contests" | "questions" | "participants" | "submissions",
  ) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!contest) {
    return (
      <EmptyState
        title="No competitions created yet"
        description="Create your first ITronix 2026 coding competition to configure tracks, questions, and participant registrations."
        action={
          <Button onClick={() => onNavigate("contests")}>
            Create First Competition
          </Button>
        }
      />
    );
  }

  async function toggleRegistration() {
    if (!contest) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/contests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contest_id: contest.id,
          title: contest.title,
          slug: contest.slug,
          description: contest.description,
          duration_minutes: contest.duration_minutes,
          status: contest.status,
          registration_open: !contest.registration_open,
          is_common_final_round: contest.is_common_final_round,
          start_at: contest.start_at,
          end_at: contest.end_at,
          enabled_tracks: contest.tracks.map((t) => t.name),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Unable to update registration status.");
      } else {
        await onContestUpdated();
      }
    } catch {
      setError("Network error while updating registration toggle.");
    } finally {
      setBusy(false);
    }
  }

  const beginnerCount = questions.filter(
    (q) => q.track_name === "beginner",
  ).length;
  const advancedCount = questions.filter(
    (q) => q.track_name === "advanced",
  ).length;
  const queuedCount = submissions.filter((s) =>
    ["queued", "processing"].includes(s.status),
  ).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-surface p-5">
          <p className="font-mono text-xs text-muted-foreground">
            Competition Status
          </p>
          <div className="mt-2 flex items-center gap-2">
            <Badge
              variant={
                contest.status === "live"
                  ? "success"
                  : contest.status === "scheduled"
                    ? "warning"
                    : "outline"
              }
            >
              {contest.status}
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">
              {contest.duration_minutes}m
            </span>
          </div>
        </div>

        <div className="bg-surface p-5">
          <p className="font-mono text-xs text-muted-foreground">
            Registrations
          </p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
            {contest.participant_count}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {contest.started_count} started attempt
          </p>
        </div>

        <div className="bg-surface p-5">
          <p className="font-mono text-xs text-muted-foreground">
            Question Bank
          </p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
            {questions.length}
          </p>
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">
            {beginnerCount} Beginner · {advancedCount} Advanced
          </p>
        </div>

        <div className="bg-surface p-5">
          <p className="font-mono text-xs text-muted-foreground">
            Recent Submissions
          </p>
          <p className="mt-1.5 font-mono text-2xl font-medium tabular-nums text-foreground">
            {submissions.length}
          </p>
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">
            {queuedCount} queued/processing
          </p>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-error/30 bg-error/10 px-3.5 py-2.5 text-xs text-error"
        >
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-base">
              Registration &amp; Track Availability
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 pt-5 text-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-medium text-foreground">
                  New student registrations
                </p>
                <p className="text-xs text-muted-foreground">
                  {contest.registration_open
                    ? "Students can currently join Beginner or Advanced tracks."
                    : "New registrations are paused; started attempts continue."}
                </p>
              </div>
              <Button
                variant={contest.registration_open ? "destructive" : "default"}
                size="sm"
                onClick={() => void toggleRegistration()}
                disabled={busy}
              >
                {contest.registration_open ? (
                  <>
                    <Lock className="size-3.5" />
                    <span>Close Registrations</span>
                  </>
                ) : (
                  <>
                    <Unlock className="size-3.5" />
                    <span>Open Registrations</span>
                  </>
                )}
              </Button>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              {contest.tracks.map((track) => (
                <Badge key={track.id} variant="accent">
                  {track.title}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="text-base">Faculty Shortcuts</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5 pt-5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onNavigate("questions")}
            >
              Manage Questions &amp; Hidden Cases
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate("contests")}
            >
              Edit Contest Schedule
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate("participants")}
            >
              Filter Registered Students
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate("submissions")}
            >
              Monitor Live Submissions
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
