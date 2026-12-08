"use client";

import { useEffect, useState } from "react";
import { Download, Lock, Unlock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import type { AdminContest } from "@/features/admin/admin-types";
import type { RankedLeaderboardRow } from "@/lib/leaderboard";

function csvCell(value: unknown) {
  let text = value == null ? "" : String(value);
  if (/^[\t\r ]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const content = [headers, ...rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
  const blob = new Blob(["\uFEFF" + content], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

type ResultsData = {
  contest: {
    id: string;
    title: string;
    results_frozen: boolean;
    results_frozen_at: string | null;
    is_common_final_round: boolean;
  };
  beginner: RankedLeaderboardRow[];
  advanced: RankedLeaderboardRow[];
};

export function ResultsManager({
  contest,
  onContestChanged,
}: {
  contest: AdminContest | null;
  onContestChanged: () => Promise<void>;
}) {
  const [results, setResults] = useState<ResultsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null);

  const contestId = contest?.id || "";

  useEffect(() => {
    if (!contestId) return;
    let active = true;
    async function sync() {
      try {
        const response = await fetch(
          `/api/admin/results?contestId=${contestId}`,
          { cache: "no-store" },
        );
        const data = (await response.json()) as ResultsData & {
          error?: string;
        };
        if (!active) return;
        if (!response.ok) {
          setError(data.error || "Unable to load results.");
        } else {
          setResults(data);
          setError("");
        }
      } catch {
        if (active) setError("Network error while loading results.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void sync();
    return () => {
      active = false;
    };
  }, [contestId]);

  async function toggleFreeze(action: "freeze" | "unfreeze") {
    if (!contestId) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contest_id: contestId, action }),
      });
      const data = (await response.json()) as ResultsData & { error?: string };
      if (!response.ok) {
        setError(data.error || "Unable to update result freeze status.");
      } else {
        setResults(data);
        setNotice(
          action === "freeze"
            ? "Final results frozen and snapshot stored."
            : "Results unfrozen and live calculation restored.",
        );
        await onContestChanged();
      }
    } catch {
      setError("Network error while updating result lock.");
    } finally {
      setBusy(false);
    }
  }

  function exportFinalResultsCsv() {
    if (!results) return;
    const all = [...results.beginner, ...results.advanced];
    downloadCsv(
      `codearena-final-results-${contest?.slug || "contest"}.csv`,
      [
        "Track",
        "Rank",
        "Full Name",
        "Roll / PRN",
        "Course",
        "Academic Year",
        "Division",
        "Solved",
        "Total Questions",
        "Wrong Attempts",
        "Total Score",
        "Max Possible",
        "Completion Seconds",
        "Final Score At",
        "Frozen",
      ],
      all.map((r) => [
        r.track_title,
        r.rank,
        r.full_name,
        r.student_number || "",
        r.program,
        r.academic_year,
        r.division || "",
        r.solved_count,
        r.total_questions,
        r.wrong_attempts,
        r.total_score,
        r.max_possible_score,
        r.completion_seconds ?? "",
        r.final_score_at ?? "",
        results.contest.results_frozen ? "Yes" : "No",
      ]),
    );
  }

  function exportTrackMatrixCsv(trackName: "beginner" | "advanced") {
    if (!results) return;
    const rows = trackName === "beginner" ? results.beginner : results.advanced;
    const sampleQuestions = rows[0]?.question_breakdown || [];
    const questionHeaders = sampleQuestions.map(
      (q) => `Q${q.display_order}: ${q.title} (${q.max_marks})`,
    );
    downloadCsv(
      `codearena-${trackName}-question-matrix.csv`,
      ["Rank", "Name", "Roll / PRN", "Course", "Year", "Total Score", ...questionHeaders],
      rows.map((r) => [
        r.rank,
        r.full_name,
        r.student_number || "",
        r.program,
        r.academic_year,
        r.total_score,
        ...r.question_breakdown.map((q) => q.best_score),
      ]),
    );
  }

  if (!contest) {
    return (
      <EmptyState
        title="Select a competition"
        description="Choose a competition to inspect track leaderboards, freeze final standings, and export Excel-compatible CSV reports."
      />
    );
  }

  if (loading && !results) {
    return <LoadingState label="Computing track standings" />;
  }

  const renderTrackTable = (
    title: string,
    trackKey: "beginner" | "advanced",
    rows: RankedLeaderboardRow[],
  ) => (
    <Card>
      <CardHeader className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <CardTitle className="text-base">
            {title} ({rows.length})
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            Top 3 positions:{" "}
            {rows.slice(0, 3).length > 0
              ? rows
                  .slice(0, 3)
                  .map((r) => `#${r.rank} ${r.full_name} (${r.total_score})`)
                  .join(" · ")
              : "No ranked participants yet"}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={rows.length === 0}
          onClick={() => exportTrackMatrixCsv(trackKey)}
        >
          <Download className="size-3.5" />
          <span>Question Matrix CSV</span>
        </Button>
      </CardHeader>

      <CardContent className="p-0">
        {rows.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={`No participants in ${title}`}
              description="Standings will populate once students register and submit in this track."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 font-mono text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Pos</th>
                  <th className="px-4 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Roll / PRN</th>
                  <th className="px-4 py-3 font-medium">Course</th>
                  <th className="px-4 py-3 font-medium">Solved</th>
                  <th className="px-4 py-3 font-medium">Wrong</th>
                  <th className="px-4 py-3 font-medium text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => {
                  const key = `${trackKey}-${r.student_id}`;
                  const isOpen = expandedStudent === key;
                  return (
                    <tr
                      key={key}
                      onClick={() =>
                        setExpandedStudent(isOpen ? null : key)
                      }
                      className="cursor-pointer hover:bg-surface-elevated/40"
                    >
                      <td className="px-4 py-3 font-mono">
                        <Badge
                          variant={
                            r.rank === 1
                              ? "accent"
                              : r.rank <= 3
                                ? "warning"
                                : "outline"
                          }
                        >
                          #{r.rank}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">
                          {r.full_name}
                        </p>
                        {isOpen && r.question_breakdown.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {r.question_breakdown.map((q) => (
                              <span
                                key={q.question_id}
                                className="rounded border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-muted-foreground"
                              >
                                Q{q.display_order}: {q.best_score}/{q.max_marks}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {r.student_number || "—"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {r.academic_year} {r.program}
                        {r.division ? ` · ${r.division}` : ""}
                      </td>
                      <td className="px-4 py-3 font-mono text-foreground">
                        {r.solved_count}/{r.total_questions}
                      </td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">
                        {r.wrong_attempts}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium text-foreground">
                        {r.total_score} / {r.max_possible_score}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            {results?.contest.results_frozen ? (
              <Badge variant="success">
                <Lock className="size-3" />
                Final Results Frozen
              </Badge>
            ) : (
              <Badge variant="warning">Live Provisional Results</Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Click any student row to inspect question-wise marks. Freeze results
            to lock official rankings before publishing.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={exportFinalResultsCsv}
            disabled={
              !results ||
              results.beginner.length + results.advanced.length === 0
            }
          >
            <Download className="size-3.5" />
            <span>Export Final Results CSV</span>
          </Button>
          {results?.contest.results_frozen ? (
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => void toggleFreeze("unfreeze")}
            >
              <Unlock className="size-3.5" />
              <span>Unfreeze Results</span>
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={busy}
              onClick={() => void toggleFreeze("freeze")}
            >
              <Lock className="size-3.5" />
              <span>Freeze Final Results</span>
            </Button>
          )}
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
      {notice && (
        <p
          role="status"
          className="rounded-md border border-success/30 bg-success/10 px-3.5 py-2.5 text-xs text-success"
        >
          {notice}
        </p>
      )}

      {results && (
        <div className="space-y-6">
          {renderTrackTable(
            "Beginner Track Leaderboard",
            "beginner",
            results.beginner,
          )}
          {renderTrackTable(
            "Advanced Track Leaderboard",
            "advanced",
            results.advanced,
          )}
        </div>
      )}
    </div>
  );
}
