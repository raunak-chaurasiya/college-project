"use client";

import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AdminSubmission } from "@/features/admin/admin-types";

export function SubmissionsMonitor({
  submissions,
  onRefresh,
  refreshing,
}: {
  submissions: AdminSubmission[];
  onRefresh: () => Promise<void>;
  refreshing: boolean;
}) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [trackFilter, setTrackFilter] = useState("all");

  const filtered = useMemo(() => {
    return submissions.filter((s) => {
      if (statusFilter !== "all" && s.status !== statusFilter) return false;
      if (trackFilter !== "all" && s.track_name !== trackFilter) return false;
      return true;
    });
  }, [submissions, statusFilter, trackFilter]);

  return (
    <Card>
      <CardHeader className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
        <CardTitle className="text-base">
          Submission Activity ({filtered.length})
        </CardTitle>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-36">
            <Select value={trackFilter} onValueChange={setTrackFilter}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All tracks</SelectItem>
                <SelectItem value="beginner">Beginner</SelectItem>
                <SelectItem value="advanced">Advanced</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-44">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="queued">Queued</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="accepted">Accepted</SelectItem>
                <SelectItem value="partial">Partial</SelectItem>
                <SelectItem value="wrong_answer">Wrong Answer</SelectItem>
                <SelectItem value="compile_error">Compile Error</SelectItem>
                <SelectItem value="runtime_error">Runtime Error</SelectItem>
                <SelectItem value="time_limit_exceeded">TLE</SelectItem>
                <SelectItem value="memory_limit_exceeded">MLE</SelectItem>
                <SelectItem value="evaluation_error">Evaluation Error</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void onRefresh()}
            disabled={refreshing}
          >
            <RefreshCw
              className={`size-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-5">
        {filtered.length === 0 ? (
          <EmptyState
            title="No submission activity yet"
            description="Student submissions for the selected competition and filters will appear here."
          />
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 font-mono text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Track</th>
                  <th className="px-4 py-3 font-medium">Question</th>
                  <th className="px-4 py-3 font-medium">Lang</th>
                  <th className="px-4 py-3 font-medium">Verdict</th>
                  <th className="px-4 py-3 font-medium">Score</th>
                  <th className="px-4 py-3 font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">
                        {s.student_name}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {s.student_number} · {s.academic_year} {s.program}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">
                      {s.track_name}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {s.question_title}
                    </td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">
                      {s.language}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          s.status === "accepted"
                            ? "success"
                            : s.status === "partial" ||
                                s.status === "time_limit_exceeded" ||
                                s.status === "memory_limit_exceeded"
                              ? "warning"
                              : ["queued", "processing"].includes(s.status)
                                ? "accent"
                                : "error"
                        }
                      >
                        {s.status.replaceAll("_", " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-foreground">
                      {s.score}/{s.max_score} ({s.passed_test_cases}/
                      {s.total_test_cases})
                    </td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">
                      {new Date(s.created_at).toLocaleTimeString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
