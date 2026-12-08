"use client";

import { useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AdminContest } from "@/features/admin/admin-types";
import type { ContestStatus, TrackName } from "@/types/database";

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toUtcIsoOrNull(localValue: string): string | null {
  if (!localValue.trim()) return null;
  return new Date(localValue).toISOString();
}

export function ContestsManager({
  contests,
  selectedContest,
  onSelectContest,
  onSaved,
}: {
  contests: AdminContest[];
  selectedContest: AdminContest | null;
  onSelectContest: (contestId: string) => void;
  onSaved: (contestId?: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<"edit" | "create">(
    selectedContest ? "edit" : "create",
  );
  const [title, setTitle] = useState(selectedContest?.title || "");
  const [slug, setSlug] = useState(selectedContest?.slug || "");
  const [description, setDescription] = useState(
    selectedContest?.description || "",
  );
  const [durationMinutes, setDurationMinutes] = useState(
    String(selectedContest?.duration_minutes || 60),
  );
  const [status, setStatus] = useState<ContestStatus>(
    selectedContest?.status || "live",
  );
  const [registrationOpen, setRegistrationOpen] = useState(
    selectedContest?.registration_open ?? true,
  );
  const [isCommonFinalRound, setIsCommonFinalRound] = useState(
    selectedContest?.is_common_final_round ?? false,
  );
  const [startAt, setStartAt] = useState(
    toLocalDateTimeInput(selectedContest?.start_at || null),
  );
  const [endAt, setEndAt] = useState(
    toLocalDateTimeInput(selectedContest?.end_at || null),
  );
  const [enabledTracks, setEnabledTracks] = useState<TrackName[]>(
    selectedContest?.tracks.length
      ? selectedContest.tracks.map((t) => t.name)
      : ["beginner", "advanced"],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function loadContestIntoForm(c: AdminContest) {
    setMode("edit");
    setTitle(c.title);
    setSlug(c.slug);
    setDescription(c.description);
    setDurationMinutes(String(c.duration_minutes));
    setStatus(c.status);
    setRegistrationOpen(c.registration_open);
    setIsCommonFinalRound(c.is_common_final_round);
    setStartAt(toLocalDateTimeInput(c.start_at));
    setEndAt(toLocalDateTimeInput(c.end_at));
    setEnabledTracks(
      c.tracks.length ? c.tracks.map((t) => t.name) : ["beginner", "advanced"],
    );
    setError("");
    setSuccess("");
    onSelectContest(c.id);
  }

  function startNewContest() {
    setMode("create");
    setTitle("");
    setSlug("");
    setDescription("");
    setDurationMinutes("60");
    setStatus("scheduled");
    setRegistrationOpen(true);
    setIsCommonFinalRound(false);
    setStartAt("");
    setEndAt("");
    setEnabledTracks(["beginner", "advanced"]);
    setError("");
    setSuccess("");
  }

  function toggleTrack(name: TrackName) {
    setEnabledTracks((prev) => {
      if (prev.includes(name)) {
        if (prev.length === 1) return prev;
        return prev.filter((t) => t !== name);
      }
      return [...prev, name];
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");

    const payload = {
      ...(mode === "edit" && selectedContest
        ? { contest_id: selectedContest.id }
        : {}),
      title,
      slug,
      description,
      duration_minutes: Number(durationMinutes) || 60,
      status,
      registration_open: registrationOpen,
      is_common_final_round: isCommonFinalRound,
      start_at: toUtcIsoOrNull(startAt),
      end_at: toUtcIsoOrNull(endAt),
      enabled_tracks: enabledTracks,
    };

    try {
      const response = await fetch("/api/admin/contests", {
        method: mode === "edit" ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        error?: string;
        contest?: { id: string };
      };
      if (!response.ok) {
        setError(data.error || "Unable to save competition.");
        setBusy(false);
        return;
      }

      setSuccess(
        mode === "edit"
          ? "Competition updated and audit logged."
          : "New competition created and audit logged.",
      );
      await onSaved(data.contest?.id);
    } catch {
      setError("Network error while saving competition.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-5">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
          <CardTitle className="text-base">Existing Competitions</CardTitle>
          <Button size="sm" onClick={startNewContest}>
            New Contest
          </Button>
        </CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {contests.length === 0 ? (
            <p className="p-5 text-sm text-muted-foreground">
              No competitions created yet.
            </p>
          ) : (
            contests.map((c) => {
              const active = mode === "edit" && selectedContest?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => loadContestIntoForm(c)}
                  className={`flex w-full items-start justify-between gap-3 px-5 py-4 text-left transition-colors cursor-pointer ${
                    active ? "bg-surface-elevated" : "hover:bg-surface-elevated/50"
                  }`}
                >
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-foreground">
                      {c.title}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {c.duration_minutes}m · {c.participant_count} participants
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge
                      variant={
                        c.status === "live"
                          ? "success"
                          : c.status === "scheduled"
                            ? "warning"
                            : "outline"
                      }
                    >
                      {c.status}
                    </Badge>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {c.registration_open ? "Reg Open" : "Reg Closed"}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-7">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-base">
            {mode === "edit" ? "Edit Competition" : "Create Competition"}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Contest title" htmlFor="contest-title" required>
                <Input
                  id="contest-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ITronix 2026 Coding Challenge"
                  required
                />
              </FormField>
              <FormField
                label="URL slug"
                htmlFor="contest-slug"
                hint="Lowercase letters, numbers, hyphens"
                required
              >
                <Input
                  id="contest-slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="itronix-2026"
                  required
                />
              </FormField>
            </div>

            <FormField label="Description" htmlFor="contest-desc">
              <textarea
                id="contest-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe eligibility and instructions for participants."
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:border-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                label="Duration (minutes)"
                htmlFor="contest-duration"
                required
              >
                <Input
                  id="contest-duration"
                  type="number"
                  min={15}
                  max={180}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                />
              </FormField>

              <FormField label="Contest status" htmlFor="contest-status" required>
                <Select
                  value={status}
                  onValueChange={(v) => setStatus(v as ContestStatus)}
                >
                  <SelectTrigger id="contest-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft (hidden)</SelectItem>
                    <SelectItem value="scheduled">Scheduled</SelectItem>
                    <SelectItem value="live">Live</SelectItem>
                    <SelectItem value="ended">Ended</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Registration" htmlFor="contest-reg">
                <Select
                  value={registrationOpen ? "open" : "closed"}
                  onValueChange={(v) => setRegistrationOpen(v === "open")}
                >
                  <SelectTrigger id="contest-reg">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Window start (local)"
                htmlFor="contest-start"
                hint="Optional global start time"
              >
                <Input
                  id="contest-start"
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                />
              </FormField>
              <FormField
                label="Window end (local)"
                htmlFor="contest-end"
                hint="Optional global cutoff time"
              >
                <Input
                  id="contest-end"
                  type="datetime-local"
                  value={endAt}
                  onChange={(e) => setEndAt(e.target.value)}
                />
              </FormField>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-foreground">
                Enabled Tracks
              </p>
              <div className="flex flex-wrap gap-4">
                {(["beginner", "advanced"] as const).map((trackKey) => (
                  <label
                    key={trackKey}
                    className="flex items-center gap-2 text-sm text-foreground cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={enabledTracks.includes(trackKey)}
                      onChange={() => toggleTrack(trackKey)}
                      className="size-4 accent-[#C7F36B]"
                    />
                    <span className="capitalize">{trackKey} Track</span>
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2 pt-2 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCommonFinalRound}
                  onChange={(e) => setIsCommonFinalRound(e.target.checked)}
                  className="size-4 accent-[#C7F36B]"
                />
                <span>
                  Mark as Common Final Round (for overall champion selection using shared questions)
                </span>
              </label>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-md border border-error/30 bg-error/10 px-3 py-2 text-xs text-error"
              >
                {error}
              </p>
            )}
            {success && (
              <p
                role="status"
                className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs text-success"
              >
                {success}
              </p>
            )}

            <Button type="submit" disabled={busy}>
              {busy
                ? "Saving…"
                : mode === "edit"
                  ? "Save Competition Changes"
                  : "Create Competition"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
