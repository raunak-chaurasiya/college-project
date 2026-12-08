"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import type { QuestionBreakdownItem } from "@/lib/leaderboard";
import { cn } from "@/lib/utils";
import type { ContestStatus, TrackName } from "@/types/database";

type PublicLeaderboardRow = {
  rank: number;
  is_me: boolean;
  track_code: TrackName;
  track_name: string;
  full_name: string;
  program: string;
  academic_year: string;
  total_score: number;
  max_possible_score: number;
  solved_count: number;
  total_questions: number;
  wrong_attempts: number;
  final_score_at: string | null;
  completion_seconds: number | null;
  submission_status: string;
  question_breakdown: QuestionBreakdownItem[];
};

type LeaderboardPayload = {
  contest: {
    id: string;
    title: string;
    status: ContestStatus;
    results_frozen: boolean;
    results_frozen_at: string | null;
    is_common_final_round: boolean;
  };
  beginner: PublicLeaderboardRow[];
  advanced: PublicLeaderboardRow[];
  myRow: PublicLeaderboardRow | null;
  defaultTrack: TrackName;
};

function formatDurationSeconds(seconds: number | null): string {
  if (seconds === null) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
}

function formatCompletionTime(
  seconds: number | null,
  achievedAt: string | null,
): string {
  if (!achievedAt) return "No scored submission";
  const timeStr = new Date(achievedAt).toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
  return seconds !== null
    ? `${formatDurationSeconds(seconds)} (${timeStr})`
    : timeStr;
}

export function LeaderboardView({ contestId }: { contestId: string }) {
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [track, setTrack] = useState<TrackName>("beginner");
  const [initializedTrack, setInitializedTrack] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchStandings = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const response = await fetch(`/api/leaderboard/${contestId}`, {
          cache: "no-store",
        });
        const payload = (await response.json()) as LeaderboardPayload & {
          error?: string;
        };
        if (!response.ok) {
          setError(payload.error || "Unable to load leaderboard.");
          setLoading(false);
          setRefreshing(false);
          return;
        }
        setData(payload);
        if (!initializedTrack) {
          setTrack(payload.defaultTrack || "beginner");
          setInitializedTrack(true);
        }
        setError("");
      } catch {
        setError("Network error while refreshing leaderboard.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [contestId, initializedTrack],
  );

  useEffect(() => {
    let active = true;
    async function initialLoad() {
      try {
        const response = await fetch(`/api/leaderboard/${contestId}`, {
          cache: "no-store",
        });
        const payload = (await response.json()) as LeaderboardPayload & {
          error?: string;
        };
        if (!active) return;
        if (!response.ok) {
          setError(payload.error || "Unable to load leaderboard.");
          setLoading(false);
          return;
        }
        setData(payload);
        setTrack((current) =>
          initializedTrack ? current : payload.defaultTrack || "beginner",
        );
        setInitializedTrack(true);
        setError("");
      } catch {
        if (active) setError("Network error while loading leaderboard.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void initialLoad();
    return () => {
      active = false;
    };
  }, [contestId, initializedTrack]);

  useEffect(() => {
    if (!data || data.contest.results_frozen) return;
    const id = window.setInterval(() => {
      void fetchStandings(false);
    }, 10_000);
    return () => window.clearInterval(id);
  }, [data, fetchStandings]);

  if (loading) {
    return (
      <LoadingState
        label="Loading track leaderboards"
        description="Calculating best scores per question and tie-breakers."
      />
    );
  }

  if (error || !data) {
    return (
      <p
        role="alert"
        className="rounded-md border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
      >
        {error || "Leaderboard unavailable."}
      </p>
    );
  }

  const { contest, beginner, advanced, myRow } = data;
  const visibleRows = track === "beginner" ? beginner : advanced;

  return (
    <div className="space-y-8">
      {/* Status Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {contest.results_frozen ? (
              <Badge variant="success">
                <Lock className="size-3" />
                Final Results Frozen
              </Badge>
            ) : (
              <Badge variant="accent">Provisional Standings</Badge>
            )}
            {contest.is_common_final_round && (
              <Badge variant="outline">Common Final Round</Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {contest.results_frozen
              ? "Official rankings have been verified and frozen by faculty."
              : "Beginner and Advanced tracks are ranked separately. Updates every 10 seconds."}
          </p>
        </div>

        {!contest.results_frozen && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchStandings(true)}
            disabled={refreshing}
          >
            <RefreshCw
              className={cn("size-3.5", refreshing && "animate-spin")}
            />
            <span>Refresh</span>
          </Button>
        )}
      </div>

      {/* Personal Student Summary & Question-Wise Breakdown */}
      {myRow && (
        <Card>
          <CardHeader className="border-b border-border pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                Your Performance · {myRow.track_name}
              </CardTitle>
              <Badge variant="outline">
                {contest.results_frozen
                  ? "Finalized"
                  : myRow.submission_status.replaceAll("_", " ")}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-5 pt-5">
            <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-4">
              <div className="bg-background px-4 py-3">
                <p className="font-mono text-[11px] text-muted-foreground">
                  Track Rank
                </p>
                <p className="mt-1 font-mono text-xl font-medium tabular-nums text-accent">
                  #{myRow.rank}
                </p>
              </div>
              <div className="bg-background px-4 py-3">
                <p className="font-mono text-[11px] text-muted-foreground">
                  Total Score
                </p>
                <p className="mt-1 font-mono text-xl font-medium tabular-nums text-foreground">
                  {myRow.total_score} / {myRow.max_possible_score}
                </p>
              </div>
              <div className="bg-background px-4 py-3">
                <p className="font-mono text-[11px] text-muted-foreground">
                  Solved
                </p>
                <p className="mt-1 font-mono text-xl font-medium tabular-nums text-foreground">
                  {myRow.solved_count} / {myRow.total_questions}
                </p>
              </div>
              <div className="bg-background px-4 py-3">
                <p className="font-mono text-[11px] text-muted-foreground">
                  Final Score Time
                </p>
                <p className="mt-1 font-mono text-xs font-medium text-foreground">
                  {formatCompletionTime(
                    myRow.completion_seconds,
                    myRow.final_score_at,
                  )}
                </p>
              </div>
            </div>

            {myRow.question_breakdown.length > 0 && (
              <div className="space-y-2">
                <p className="font-mono text-xs text-muted-foreground">
                  Question-wise Breakdown (best valid score retained)
                </p>
                <div className="divide-y divide-border rounded-md border border-border bg-background">
                  {myRow.question_breakdown.map((q) => (
                    <div
                      key={q.question_id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-accent">
                          Q{q.display_order}
                        </span>
                        <span className="font-medium text-foreground">
                          {q.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono">
                        <span className="text-muted-foreground">
                          {q.attempts} tries
                        </span>
                        <Badge
                          variant={
                            q.solved
                              ? "success"
                              : q.best_score > 0
                                ? "warning"
                                : "outline"
                          }
                        >
                          {q.best_score} / {q.max_marks} pts
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Separate Track Tabs */}
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Track leaderboards"
          className="flex flex-wrap items-center justify-between gap-4 border-b border-border"
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              role="tab"
              aria-selected={track === "beginner"}
              onClick={() => setTrack("beginner")}
              className={cn(
                "border-b-2 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer",
                track === "beginner"
                  ? "border-accent text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              Beginner Track ({beginner.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={track === "advanced"}
              onClick={() => setTrack("advanced")}
              className={cn(
                "border-b-2 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer",
                track === "advanced"
                  ? "border-accent text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              Advanced Track ({advanced.length})
            </button>
          </div>
          <p className="pb-2 font-mono text-xs text-muted-foreground">
            Ranked by score · solved · earliest time · fewer wrong tries
          </p>
        </div>

        {visibleRows.length === 0 ? (
          <EmptyState
            title={`No participants ranked in ${track === "beginner" ? "Beginner" : "Advanced"} Track`}
            description="Participants will appear here as soon as they join this track and submit solutions."
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border bg-surface">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 font-mono text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Rank</th>
                  <th className="px-4 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Course &amp; Year</th>
                  <th className="px-4 py-3 font-medium">Solved</th>
                  <th className="px-4 py-3 font-medium">Completion Time</th>
                  <th className="px-4 py-3 font-medium text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleRows.map((row) => (
                  <tr
                    key={`${row.track_code}-${row.rank}-${row.full_name}`}
                    className={cn(
                      row.is_me && "bg-accent/[0.06]",
                    )}
                  >
                    <td className="px-4 py-3.5 font-mono">
                      <span
                        className={cn(
                          "inline-flex min-w-7 items-center justify-center rounded border px-1.5 py-0.5 text-xs font-medium tabular-nums",
                          row.rank === 1
                            ? "border-accent/50 bg-accent/15 text-accent"
                            : row.rank === 2
                              ? "border-foreground/30 bg-surface-elevated text-foreground"
                              : row.rank === 3
                                ? "border-warning/40 bg-warning/10 text-warning"
                                : "border-border bg-background text-muted-foreground",
                        )}
                      >
                        #{row.rank}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-medium text-foreground">
                        {row.full_name}
                      </span>
                      {row.is_me && (
                        <Badge variant="accent" className="ml-2">
                          You
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted-foreground">
                      {row.academic_year} · {row.program}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-foreground">
                      {row.solved_count} / {row.total_questions}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted-foreground">
                      {formatCompletionTime(
                        row.completion_seconds,
                        row.final_score_at,
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-medium tabular-nums text-foreground">
                      {row.total_score}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
