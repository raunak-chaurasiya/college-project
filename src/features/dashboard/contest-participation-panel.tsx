"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Lock,
  ShieldCheck,
  TerminalSquare,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { DashboardContest } from "@/features/dashboard/dashboard-data";
import { cn } from "@/lib/utils";
import type { TrackName } from "@/types/database";

const TRACK_GUIDE: Record<
  TrackName,
  { label: string; summary: string; detail: string }
> = {
  beginner: {
    label: "Beginner Track",
    summary:
      "For students who are new to programming or have basic logical knowledge.",
    detail:
      "Focuses on clean input/output and foundational problem logic. Python is recommended for beginners, while C, C++, and Java are all available.",
  },
  advanced: {
    label: "Advanced Track",
    summary:
      "For students who are comfortable with programming and algorithmic challenges.",
    detail:
      "Focuses on arrays, strings, hashing, and structured problem solving under strict runtime and memory limits.",
  },
};

const COMPETITION_INFO = [
  {
    label: "Duration",
    value: "60 minutes per participant, tracked by server timestamps",
  },
  {
    label: "Languages",
    value: "C, C++, Python, and Java (isolated Judge0 execution)",
  },
  {
    label: "Eligibility",
    value: "B.Com, BCA, BSc Computer Science, and BSc IT (FY, SY, TY)",
  },
  {
    label: "Track Locking",
    value: "Switch tracks freely until you start; locks once attempt begins",
  },
] as const;

function formatIstDateTime(iso: string | null): string {
  if (!iso) return "Open now";
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function ContestCardItem({
  contest,
  serverNowMs,
}: {
  contest: DashboardContest;
  serverNowMs: number;
}) {
  const router = useRouter();
  const initialTrack: TrackName =
    contest.participation?.track_name || "beginner";
  const [selectedTrack, setSelectedTrack] = useState<TrackName>(initialTrack);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const participation = contest.participation;
  const isStarted = Boolean(participation?.started_at);
  const isExpired = Boolean(
    participation?.expires_at &&
      new Date(participation.expires_at).getTime() <= serverNowMs,
  );
  const startsInFuture = Boolean(
    contest.start_at && new Date(contest.start_at).getTime() > serverNowMs,
  );

  const trackChanged =
    Boolean(participation) && selectedTrack !== participation?.track_name;

  async function handleJoinOrUpdate() {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(`/api/contests/${contest.id}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackName: selectedTrack }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Unable to save track selection.");
        setBusy(false);
        return;
      }
      setSuccess(
        participation
          ? `Track updated to ${TRACK_GUIDE[selectedTrack].label}.`
          : `Joined ${contest.title} on ${TRACK_GUIDE[selectedTrack].label}.`,
      );
      router.refresh();
    } catch {
      setError("Network error while saving track selection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="overflow-hidden rounded-lg border border-border bg-surface">
      {/* Contest Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border p-6 sm:flex-row sm:items-start">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">Live</Badge>
            {participation ? (
              isExpired ? (
                <Badge variant="outline">Attempt Completed</Badge>
              ) : isStarted ? (
                <Badge variant="accent">Attempt In Progress</Badge>
              ) : (
                <Badge variant="accent">Registered</Badge>
              )
            ) : (
              <Badge variant="outline">Not Registered</Badge>
            )}
            <span className="font-mono text-xs text-muted-foreground">
              {contest.duration_minutes} minutes
            </span>
          </div>
          <h3 className="font-display text-xl font-medium tracking-tight text-foreground">
            {contest.title}
          </h3>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {contest.description ||
              "College-level coding competition across Beginner and Advanced tracks."}
          </p>
        </div>

        <div className="shrink-0 space-y-1 text-left font-mono text-xs text-muted-foreground sm:text-right">
          <p className="inline-flex items-center gap-1.5 text-foreground">
            <CalendarClock className="size-3.5 text-accent" strokeWidth={1.5} />
            <span>
              {startsInFuture
                ? `Starts ${formatIstDateTime(contest.start_at)}`
                : "Available now"}
            </span>
          </p>
          {contest.end_at && (
            <p>Closes {formatIstDateTime(contest.end_at)}</p>
          )}
        </div>
      </div>

      {/* Track Selection */}
      <div className="space-y-5 p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h4 className="font-display text-base font-medium text-foreground">
              {isStarted
                ? "Your locked competition track"
                : "Select your competition track"}
            </h4>
            <p className="text-xs text-muted-foreground">
              All courses (B.Com, BCA, BSc CS, BSc IT) may select either track.
              One track per contest.
            </p>
          </div>
          {participation && (
            <div className="inline-flex items-center gap-1.5 font-mono text-xs text-foreground">
              {isStarted ? (
                <>
                  <Lock className="size-3.5 text-accent" strokeWidth={1.5} />
                  <span>
                    Locked: {participation.track_title || TRACK_GUIDE[selectedTrack].label}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2
                    className="size-3.5 text-success"
                    strokeWidth={1.5}
                  />
                  <span>
                    Selected: {participation.track_title || TRACK_GUIDE[selectedTrack].label}
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label={`Select track for ${contest.title}`}
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {(["beginner", "advanced"] as const).map((trackKey, index) => {
            const trackRow = contest.tracks.find((t) => t.name === trackKey);
            const guide = TRACK_GUIDE[trackKey];
            const active = selectedTrack === trackKey;
            const disabled = isStarted || !trackRow;

            return (
              <button
                key={trackKey}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={disabled}
                onClick={() => {
                  setSelectedTrack(trackKey);
                  setError("");
                  setSuccess("");
                }}
                className={cn(
                  "flex flex-col justify-between gap-3 rounded-lg border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-accent bg-surface-elevated"
                    : "border-border bg-background hover:border-[#3b4448]",
                  disabled && !active && "opacity-50",
                  disabled ? "cursor-not-allowed" : "cursor-pointer",
                )}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-accent">
                      Track 0{index + 1}
                    </span>
                    {active && (
                      <Badge variant="accent">
                        {isStarted ? "Locked" : "Selected"}
                      </Badge>
                    )}
                  </div>
                  <p className="font-display text-base font-medium text-foreground">
                    {trackRow?.title || guide.label}
                  </p>
                  <p className="text-xs font-medium leading-relaxed text-foreground/90">
                    {guide.summary}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {guide.detail}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-error/30 bg-error/10 px-3.5 py-2.5 text-xs text-error"
          >
            {error}
          </p>
        )}

        {success && (
          <p
            role="status"
            className="rounded-md border border-success/30 bg-success/10 px-3.5 py-2.5 text-xs text-success"
          >
            {success}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-3">
            {!isStarted && (
              <Button
                onClick={handleJoinOrUpdate}
                disabled={busy || (Boolean(participation) && !trackChanged)}
                variant={participation && !trackChanged ? "secondary" : "default"}
              >
                {busy
                  ? "Saving track…"
                  : !participation
                    ? "Join Competition"
                    : trackChanged
                      ? "Switch Track"
                      : "Track Joined"}
              </Button>
            )}

            {participation && (
              <Button
                asChild
                variant={isStarted && !isExpired ? "default" : "secondary"}
              >
                <Link href={`/contest/${contest.id}`}>
                  <span>
                    {isExpired
                      ? "View Attempt Summary"
                      : isStarted
                        ? "Resume Contest"
                        : "Enter Contest"}
                  </span>
                  <ArrowRight className="size-4" strokeWidth={1.5} />
                </Link>
              </Button>
            )}
          </div>

          <span className="font-mono text-xs text-muted-foreground">
            {isExpired
              ? "Time expired"
              : isStarted
                ? "60-min timer active"
                : participation
                  ? "Timer starts only inside contest lobby"
                  : "Join a track to unlock contest entry"}
          </span>
        </div>
      </div>
    </article>
  );
}

export function ContestParticipationPanel({
  liveContests,
  serverNowIso,
}: {
  liveContests: DashboardContest[];
  serverNowIso: string;
}) {
  const serverNowMs = new Date(serverNowIso).getTime();

  return (
    <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-mono text-xs text-accent">
              Available Competitions
            </p>
            <h2 className="font-display text-xl font-medium tracking-tight text-foreground">
              Active competition &amp; track selection
            </h2>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {liveContests.length} live
          </span>
        </div>

        {liveContests.length === 0 ? (
          <EmptyState
            icon={Trophy}
            title="No live competitions right now"
            description="Check the upcoming schedule below. When faculty publish a live ITronix round, it will appear here for track selection."
          />
        ) : (
          <div className="space-y-6">
            {liveContests.map((contest) => (
              <ContestCardItem
                key={contest.id}
                contest={contest}
                serverNowMs={serverNowMs}
              />
            ))}
          </div>
        )}
      </div>

      <aside className="space-y-4 lg:col-span-4">
        <div>
          <p className="font-mono text-xs text-accent">Rules &amp; Format</p>
          <h2 className="font-display text-xl font-medium tracking-tight text-foreground">
            Competition brief
          </h2>
        </div>

        <div className="rounded-lg border border-border bg-surface">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <span className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
              <Clock className="size-4 text-accent" strokeWidth={1.5} />
              <span>60-Minute Format</span>
            </span>
            <Badge variant="outline">Server Timed</Badge>
          </div>

          <dl className="divide-y divide-border">
            {COMPETITION_INFO.map((item) => (
              <div key={item.label} className="space-y-1 px-5 py-3.5">
                <dt className="font-mono text-[11px] text-muted-foreground">
                  {item.label}
                </dt>
                <dd className="text-xs leading-relaxed text-foreground">
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>

          <div className="space-y-2 border-t border-border bg-surface-elevated/40 px-5 py-4 text-xs leading-relaxed text-muted-foreground">
            <p className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <TerminalSquare className="size-3.5 text-accent" strokeWidth={1.5} />
              <span>Instructions</span>
            </p>
            <ul className="space-y-1.5">
              <li>1. Select Beginner or Advanced and click Join Competition.</li>
              <li>2. Click Enter Contest when ready to begin your 60-minute clock.</li>
              <li>3. Solve problems using standard input/output in C, C++, Python, or Java.</li>
            </ul>
            <p className="inline-flex items-center gap-1.5 pt-1 text-[11px] text-success">
              <ShieldCheck className="size-3.5 shrink-0" strokeWidth={1.5} />
              <span>Best score per question counts toward track ranking.</span>
            </p>
          </div>
        </div>
      </aside>
    </section>
  );
}
