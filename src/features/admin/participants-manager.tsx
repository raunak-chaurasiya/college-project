"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AdminParticipant } from "@/features/admin/admin-types";
import { PROGRAMS, STUDY_YEARS } from "@/lib/constants";

function csvCell(value: unknown) {
  let text = value == null ? "" : String(value);
  if (/^[\t\r ]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function downloadParticipantsCsv(rows: AdminParticipant[]) {
  const headers = [
    "Full Name",
    "Roll / PRN",
    "Email",
    "Course",
    "Year",
    "Division",
    "Track",
    "Status",
    "Registered At",
    "Started At",
    "Expires At",
  ];
  const content = [
    headers,
    ...rows.map((p) => [
      p.full_name,
      p.student_number,
      p.email,
      p.program,
      p.study_year,
      p.division,
      p.track,
      p.submission_status,
      p.registered_at,
      p.started_at,
      p.ends_at,
    ]),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");

  const blob = new Blob(["\uFEFF" + content], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "codearena-participants.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ParticipantsManager({
  participants,
}: {
  participants: AdminParticipant[];
}) {
  const [search, setSearch] = useState("");
  const [program, setProgram] = useState("all");
  const [academicYear, setAcademicYear] = useState("all");
  const [division, setDivision] = useState("");
  const [track, setTrack] = useState("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const div = division.trim().toUpperCase();
    return participants.filter((p) => {
      if (program !== "all" && p.program !== program) return false;
      if (academicYear !== "all" && p.study_year !== academicYear) return false;
      if (div && p.division.toUpperCase() !== div) return false;
      if (track !== "all" && p.track_code !== track) return false;
      if (
        q &&
        !p.full_name.toLowerCase().includes(q) &&
        !p.student_number.toLowerCase().includes(q) &&
        !p.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [participants, search, program, academicYear, division, track]);

  return (
    <Card>
      <CardHeader className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
        <div>
          <CardTitle className="text-base">
            Registered Participants ({filtered.length} / {participants.length})
          </CardTitle>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={filtered.length === 0}
          onClick={() => downloadParticipantsCsv(filtered)}
        >
          <Download className="size-3.5" />
          <span>Export Filtered CSV</span>
        </Button>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        {/* Filters */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            placeholder="Search name, roll, email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search participants"
          />

          <Select value={program} onValueChange={setProgram}>
            <SelectTrigger aria-label="Filter by course">
              <SelectValue placeholder="All courses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All courses</SelectItem>
              {PROGRAMS.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={academicYear} onValueChange={setAcademicYear}>
            <SelectTrigger aria-label="Filter by year">
              <SelectValue placeholder="All years" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All years</SelectItem>
              {STUDY_YEARS.map((y) => (
                <SelectItem key={y} value={y}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            placeholder="Division (e.g. A)"
            value={division}
            onChange={(e) => setDivision(e.target.value)}
            aria-label="Filter by division"
          />

          <Select value={track} onValueChange={setTrack}>
            <SelectTrigger aria-label="Filter by track">
              <SelectValue placeholder="All tracks" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All tracks</SelectItem>
              <SelectItem value="beginner">Beginner Track</SelectItem>
              <SelectItem value="advanced">Advanced Track</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching participants"
            description="Adjust your course, year, division, or track filters, or wait for students to join this competition."
          />
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 font-mono text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Student</th>
                  <th className="px-4 py-3 font-medium">Roll / PRN</th>
                  <th className="px-4 py-3 font-medium">Course &amp; Year</th>
                  <th className="px-4 py-3 font-medium">Div</th>
                  <th className="px-4 py-3 font-medium">Track</th>
                  <th className="px-4 py-3 font-medium">Attempt Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{p.full_name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {p.email}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-foreground">
                      {p.student_number || "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {p.study_year} · {p.program}
                    </td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">
                      {p.division || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          p.track_code === "beginner" ? "accent" : "outline"
                        }
                      >
                        {p.track_code}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">
                        {p.submission_status.replaceAll("_", " ")}
                      </Badge>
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
