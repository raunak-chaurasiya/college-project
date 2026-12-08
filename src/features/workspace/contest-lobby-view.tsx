"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  Play,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ServerCountdown } from "@/features/workspace/server-countdown";
import type { ContestLobbyData } from "@/features/workspace/workspace-data";

export function ContestLobbyView({ data }: { data: ContestLobbyData }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const { contest, participant, questions, solvedCount, expired, serverNowIso } =
    data;

  async function handleStart() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/contests/${contest.id}/start`, {
        method: "POST",
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error || "Unable to start contest.");
        setBusy(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error while starting contest.");
      setBusy(false);
    }
  }

  if (!participant) {
    return (
      <EmptyState
        title="Track selection required"
        description="Join either the Beginner or Advanced track from your Student Dashboard before entering the contest lobby."
        action={
          <Button asChild>
            <Link href="/dashboard">Go to Student Dashboard</Link>
          </Button>
        }
      />
    );
  }

  if (!participant.started_at) {
    return (
      <Card>
        <CardHeader className="border-b border-border pb-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <Badge variant="accent">
              {participant.track_title || "Selected Track"}
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">
              {contest.duration_minutes} minutes
            </span>
          </div>
          <CardTitle className="text-2xl">
            Ready to start your 60-minute attempt
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6 pt-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-md border border-border bg-background p-4">
              <p className="font-mono text-xs text-muted-foreground">Track</p>
              <p className="mt-1 text-sm font-medium text-foreground">
                {participant.track_title}
              </p>
            </div>
            <div className="rounded-md border border-border bg-background p-4">
              <p className="font-mono text-xs text-muted-foreground">Timer</p>
              <p className="mt-1 font-mono text-sm font-medium text-foreground">
                {contest.duration_minutes}:00 server-enforced
              </p>
            </div>
            <div className="rounded-md border border-border bg-background p-4">
              <p className="font-mono text-xs text-muted-foreground">
                Track Lock
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                <Lock className="size-3.5 text-accent" strokeWidth={1.5} />
                Locks on Start
              </p>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-muted-foreground">
            Your individual {contest.duration_minutes}-minute countdown begins on
            the database server the moment you press{" "}
            <strong className="font-medium text-foreground">
              Start Competition
            </strong>
            . Refreshing the page preserves your exact deadline.
          </p>

          {error && (
            <p
              role="alert"
              className="rounded-md border border-error/30 bg-error/10 px-3.5 py-2.5 text-xs text-error"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={handleStart} disabled={busy}>
              <Play className="size-4" strokeWidth={1.75} />
              <span>{busy ? "Starting…" : "Start Competition"}</span>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/dashboard">Change Track on Dashboard</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (expired) {
    return (
      <Card>
        <CardHeader className="border-b border-border pb-5">
          <div className="mb-2 flex items-center gap-2">
            <Badge variant="outline">
              {participant.submission_status === "submitted"
                ? "Submitted"
                : "Time Expired"}
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">
              {participant.track_title}
            </span>
          </div>
          <CardTitle className="text-2xl">
            Your contest attempt has concluded
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 pt-6">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {solvedCount} of {questions.length} track questions achieved full
            marks. Submissions are now locked for this attempt.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/dashboard">Return to Dashboard</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href={`/leaderboard/${contest.id}`}>View Leaderboard</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const firstQuestion = questions[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">{participant.track_title}</Badge>
            <span className="font-mono text-xs text-muted-foreground">
              {solvedCount}/{questions.length} solved
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            <Clock className="mr-1 inline size-3.5" strokeWidth={1.5} />
            Ends at{" "}
            {new Date(participant.expires_at || "").toLocaleTimeString(
              "en-IN",
              {
                timeZone: "Asia/Kolkata",
                hour: "2-digit",
                minute: "2-digit",
              },
            )}{" "}
            IST
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {participant.expires_at && (
            <ServerCountdown
              contestId={contest.id}
              expiresAt={participant.expires_at}
              serverNowIso={serverNowIso}
              onServerExpired={() => router.refresh()}
            />
          )}
          {firstQuestion && (
            <Button asChild>
              <Link href={`/contest/${contest.id}/question/${firstQuestion.id}`}>
                <span>Open Coding Workspace</span>
                <ArrowRight className="size-4" strokeWidth={1.5} />
              </Link>
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-lg">
            Questions in {participant.track_title}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {questions.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No questions published for this track yet"
                description="Contact the faculty administrator if questions have not been loaded for your track."
              />
            </div>
          ) : (
            <div className="divide-y divide-border">
              {questions.map((q) => (
                <Link
                  key={q.id}
                  href={`/contest/${contest.id}/question/${q.id}`}
                  className="flex items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-surface-elevated"
                >
                  <div className="flex items-center gap-4">
                    <span className="flex size-9 items-center justify-center rounded-md border border-border bg-background font-mono text-xs text-accent">
                      {String(q.display_order).padStart(2, "0")}
                    </span>
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-foreground">
                        {q.title}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {q.difficulty} · {q.marks} marks
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {q.solved ? (
                      <Badge variant="success">
                        <CheckCircle2 className="size-3" strokeWidth={1.75} />
                        Solved ({q.best_score}/{q.marks})
                      </Badge>
                    ) : q.attempts > 0 ? (
                      <Badge variant="warning">
                        Best {q.best_score}/{q.marks}
                      </Badge>
                    ) : (
                      <Badge variant="outline">Not attempted</Badge>
                    )}
                    <ArrowRight
                      className="size-4 text-muted-foreground"
                      strokeWidth={1.5}
                    />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 text-success" strokeWidth={1.5} />
        <span>
          Hidden test cases are evaluated securely off-server. Each question
          retains your highest score.
        </span>
      </div>
    </div>
  );
}
