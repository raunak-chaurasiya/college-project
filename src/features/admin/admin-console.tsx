"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Award,
  ClipboardList,
  FileCode2,
  LayoutDashboard,
  ShieldAlert,
  Trophy,
  Users,
} from "lucide-react";
import { LoadingState } from "@/components/ui/loading-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  AdminAuditEntry,
  AdminContest,
  AdminParticipant,
  AdminQuestion,
  AdminSubmission,
} from "@/features/admin/admin-types";
import { AuditLogView } from "@/features/admin/audit-log-view";
import { ContestsManager } from "@/features/admin/contests-manager";
import { OverviewSection } from "@/features/admin/overview-section";
import { ParticipantsManager } from "@/features/admin/participants-manager";
import { QuestionsManager } from "@/features/admin/questions-manager";
import { ResultsManager } from "@/features/admin/results-manager";
import { SubmissionsMonitor } from "@/features/admin/submissions-monitor";
import { cn } from "@/lib/utils";

type AdminTab =
  | "overview"
  | "contests"
  | "questions"
  | "participants"
  | "submissions"
  | "results"
  | "audit";

const NAV_ITEMS: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] =
  [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "contests", label: "Competitions", icon: Trophy },
    { id: "questions", label: "Question Bank", icon: FileCode2 },
    { id: "participants", label: "Participants", icon: Users },
    { id: "submissions", label: "Submissions", icon: Activity },
    { id: "results", label: "Results & Export", icon: Award },
    { id: "audit", label: "Audit Log", icon: ClipboardList },
  ];

export function AdminConsole({
  adminName,
  initialContests,
}: {
  adminName: string;
  initialContests: AdminContest[];
}) {
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [contests, setContests] = useState<AdminContest[]>(initialContests);
  const [selectedContestId, setSelectedContestId] = useState<string>(
    initialContests[0]?.id || "",
  );

  const [questions, setQuestions] = useState<AdminQuestion[]>([]);
  const [participants, setParticipants] = useState<AdminParticipant[]>([]);
  const [submissions, setSubmissions] = useState<AdminSubmission[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditEntry[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState("");

  const selectedContest =
    contests.find((c) => c.id === selectedContestId) || contests[0] || null;

  const refreshContests = useCallback(async (preferredId?: string) => {
    const response = await fetch("/api/admin/contests", { cache: "no-store" });
    if (!response.ok) return;
    const data = (await response.json()) as { contests?: AdminContest[] };
    const next = data.contests || [];
    setContests(next);
    if (preferredId) {
      setSelectedContestId(preferredId);
    } else if (next.length > 0 && !next.some((c) => c.id === selectedContestId)) {
      setSelectedContestId(next[0].id);
    }
  }, [selectedContestId]);

  const loadContestScopedData = useCallback(async (contestId: string) => {
    setLoadingData(true);
    setError("");
    try {
      const [qRes, pRes, sRes, aRes] = await Promise.all([
        contestId
          ? fetch(`/api/admin/questions?contestId=${contestId}`, {
              cache: "no-store",
            })
          : Promise.resolve(null),
        contestId
          ? fetch(`/api/admin/participants?contestId=${contestId}`, {
              cache: "no-store",
            })
          : Promise.resolve(null),
        contestId
          ? fetch(`/api/admin/submissions?contestId=${contestId}`, {
              cache: "no-store",
            })
          : Promise.resolve(null),
        fetch("/api/admin/audit", { cache: "no-store" }),
      ]);

      if (qRes?.ok) {
        const d = (await qRes.json()) as { questions?: AdminQuestion[] };
        setQuestions(d.questions || []);
      }
      if (pRes?.ok) {
        const d = (await pRes.json()) as { participants?: AdminParticipant[] };
        setParticipants(d.participants || []);
      }
      if (sRes?.ok) {
        const d = (await sRes.json()) as { submissions?: AdminSubmission[] };
        setSubmissions(d.submissions || []);
      }
      if (aRes.ok) {
        const d = (await aRes.json()) as { logs?: AdminAuditEntry[] };
        setAuditLogs(d.logs || []);
      }
    } catch {
      setError("Unable to load faculty console data.");
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function sync() {
      try {
        const [qRes, pRes, sRes, aRes] = await Promise.all([
          selectedContestId
            ? fetch(`/api/admin/questions?contestId=${selectedContestId}`, {
                cache: "no-store",
              })
            : Promise.resolve(null),
          selectedContestId
            ? fetch(`/api/admin/participants?contestId=${selectedContestId}`, {
                cache: "no-store",
              })
            : Promise.resolve(null),
          selectedContestId
            ? fetch(`/api/admin/submissions?contestId=${selectedContestId}`, {
                cache: "no-store",
              })
            : Promise.resolve(null),
          fetch("/api/admin/audit", { cache: "no-store" }),
        ]);

        if (!active) return;

        if (qRes?.ok) {
          const d = (await qRes.json()) as { questions?: AdminQuestion[] };
          setQuestions(d.questions || []);
        }
        if (pRes?.ok) {
          const d = (await pRes.json()) as { participants?: AdminParticipant[] };
          setParticipants(d.participants || []);
        }
        if (sRes?.ok) {
          const d = (await sRes.json()) as { submissions?: AdminSubmission[] };
          setSubmissions(d.submissions || []);
        }
        if (aRes.ok) {
          const d = (await aRes.json()) as { logs?: AdminAuditEntry[] };
          setAuditLogs(d.logs || []);
        }
      } catch {
        if (active) setError("Unable to load faculty console data.");
      }
    }
    void sync();
    return () => {
      active = false;
    };
  }, [selectedContestId]);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
      {/* Sidebar */}
      <aside className="w-full shrink-0 space-y-6 lg:w-60">
        <div className="rounded-lg border border-border bg-surface p-4">
          <p className="font-mono text-[11px] text-accent">Faculty Console</p>
          <p className="mt-1 text-sm font-medium text-foreground">{adminName}</p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldAlert className="size-3.5 text-warning" />
            <span>Role: Administrator</span>
          </p>
        </div>

        <nav
          aria-label="Admin sections"
          className="flex flex-wrap gap-1.5 lg:flex-col"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors cursor-pointer",
                  active
                    ? "bg-surface-elevated text-accent border border-border font-medium"
                    : "text-muted-foreground hover:bg-surface hover:text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" strokeWidth={1.5} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 flex-1 space-y-6">
        <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-medium tracking-tight text-foreground">
              {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
            </h1>
            <p className="text-xs text-muted-foreground">
              Manage ITronix competitions, track question banks, hidden test
              cases, and live student activity.
            </p>
          </div>

          {contests.length > 0 && (
            <div className="w-full sm:w-72">
              <Select
                value={selectedContest?.id || ""}
                onValueChange={(value) => setSelectedContestId(value)}
              >
                <SelectTrigger aria-label="Active competition context">
                  <SelectValue placeholder="Select competition" />
                </SelectTrigger>
                <SelectContent>
                  {contests.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-error/30 bg-error/10 px-4 py-3 text-xs text-error"
          >
            {error}
          </p>
        )}

        {loadingData && questions.length === 0 && activeTab !== "contests" ? (
          <LoadingState
            label="Loading administration data"
            description="Fetching competition tracks, questions, and participant records."
          />
        ) : activeTab === "overview" ? (
          <OverviewSection
            contest={selectedContest}
            questions={questions}
            submissions={submissions}
            onContestUpdated={async () => {
              await refreshContests(selectedContest?.id);
              if (selectedContest?.id) {
                await loadContestScopedData(selectedContest.id);
              }
            }}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        ) : activeTab === "contests" ? (
          <ContestsManager
            contests={contests}
            selectedContest={selectedContest}
            onSelectContest={(id) => setSelectedContestId(id)}
            onSaved={async (id) => {
              await refreshContests(id);
              await loadContestScopedData(id || selectedContestId);
            }}
          />
        ) : activeTab === "questions" ? (
          <QuestionsManager
            contest={selectedContest}
            questions={questions}
            onSaved={async () => {
              if (selectedContest?.id) {
                await loadContestScopedData(selectedContest.id);
              }
            }}
          />
        ) : activeTab === "participants" ? (
          <ParticipantsManager participants={participants} />
        ) : activeTab === "submissions" ? (
          <SubmissionsMonitor
            submissions={submissions}
            refreshing={loadingData}
            onRefresh={async () => {
              if (selectedContest?.id) {
                await loadContestScopedData(selectedContest.id);
              }
            }}
          />
        ) : activeTab === "results" ? (
          <ResultsManager
            contest={selectedContest}
            onContestChanged={async () => {
              await refreshContests(selectedContest?.id);
            }}
          />
        ) : (
          <AuditLogView logs={auditLogs} />
        )}
      </div>
    </div>
  );
}
