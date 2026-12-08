"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Monaco } from "@monaco-editor/react";
import type { editor as MonacoEditor } from "monaco-editor";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Copy,
  Flag,
  History,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LoadingState } from "@/components/ui/loading-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getDraftStorageKey,
  LANGUAGE_TEMPLATES,
} from "@/features/workspace/language-templates";
import type { QuestionWorkspaceData } from "@/features/workspace/question-workspace-data";
import { ServerCountdown } from "@/features/workspace/server-countdown";
import {
  LANGUAGES,
  LANGUAGE_EDITOR_IDS,
  MAX_SOURCE_LENGTH,
  type SupportedLanguage,
} from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { SubmissionStatus } from "@/types/database";

const MonacoEditorView = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <LoadingState
      label="Initializing code editor"
      description="Loading Monaco syntax engine and language grammar."
      className="h-full min-h-[340px] rounded-none border-0"
    />
  ),
});

type SubmissionSnapshot = {
  id: string;
  language?: string;
  status: SubmissionStatus;
  score: number;
  max_score: number;
  passed_tests?: number;
  total_tests?: number;
  passed_test_cases?: number;
  total_test_cases?: number;
  execution_time?: number | null;
  memory_used?: number | null;
  error_summary?: string | null;
  created_at: string;
};

type SampleRunCaseResult = {
  sampleIndex: number;
  status: string;
  passed: boolean;
  stdout: string;
  expectedOutput: string;
  error: string | null;
  timeSec: number;
  memoryKb: number;
};

type OutputState =
  | { kind: "idle" }
  | { kind: "running_sample"; status: string }
  | {
      kind: "sample_result";
      status: string;
      errorSummary: string | null;
      results: SampleRunCaseResult[];
    }
  | { kind: "submitting" }
  | { kind: "submitted"; submission: SubmissionSnapshot }
  | { kind: "error"; message: string };

const STATUS_LABELS: Record<
  string,
  { label: string; variant: "accent" | "success" | "warning" | "error" | "outline" }
> = {
  queued: { label: "Queued", variant: "accent" },
  processing: { label: "Evaluating", variant: "accent" },
  accepted: { label: "Accepted", variant: "success" },
  partial: { label: "Partially Accepted", variant: "warning" },
  wrong_answer: { label: "Wrong Answer", variant: "error" },
  compile_error: { label: "Compilation Error", variant: "error" },
  runtime_error: { label: "Runtime Error", variant: "error" },
  time_limit_exceeded: { label: "Time Limit Exceeded", variant: "warning" },
  memory_limit_exceeded: { label: "Memory Limit Exceeded", variant: "warning" },
  evaluation_error: { label: "Internal Evaluation Error", variant: "error" },
};

function statusBadge(status: string) {
  return (
    STATUS_LABELS[status] || {
      label: status.replaceAll("_", " "),
      variant: "outline" as const,
    }
  );
}

function readDraft(
  userId: string,
  contestId: string,
  questionId: string,
  lang: SupportedLanguage,
): string {
  if (typeof window === "undefined") return LANGUAGE_TEMPLATES[lang];
  try {
    return (
      window.localStorage.getItem(
        getDraftStorageKey(userId, contestId, questionId, lang),
      ) ?? LANGUAGE_TEMPLATES[lang]
    );
  } catch {
    return LANGUAGE_TEMPLATES[lang];
  }
}

export function CodingWorkspace({ data }: { data: QuestionWorkspaceData }) {
  const router = useRouter();
  const { lobby, question, previousQuestionId, nextQuestionId } = data;
  const { contest, participant, questions, solvedCount, serverNowIso, userId } =
    lobby;
  const contestId = contest.id;
  const expiresAt = participant?.expires_at || serverNowIso;

  const [language, setLanguage] = useState<SupportedLanguage>("Python");
  const [code, setCode] = useState<string>(LANGUAGE_TEMPLATES.Python);
  const [outputTab, setOutputTab] = useState<"samples" | "output" | "history">(
    "samples",
  );
  const [outputState, setOutputState] = useState<OutputState>({ kind: "idle" });
  const [history, setHistory] = useState<SubmissionSnapshot[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [mobilePane, setMobilePane] = useState<"question" | "editor">(
    "question",
  );
  const [expired, setExpired] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const editorRef = useRef<MonacoEditor.IStandaloneCodeEditor | null>(null);
  const activeRunTokenRef = useRef<number>(0);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const response = await fetch(
        `/api/submissions?contestId=${contestId}&questionId=${question.id}`,
        { cache: "no-store" },
      );
      if (!response.ok) return;
      const payload = (await response.json()) as {
        submissions?: SubmissionSnapshot[];
      };
      setHistory(payload.submissions || []);
    } catch {
      // History stays unchanged on transient network failure
    } finally {
      setHistoryLoading(false);
    }
  }, [contestId, question.id]);

  useEffect(() => {
    return () => {
      activeRunTokenRef.current += 1;
    };
  }, []);

  function handleLanguageChange(nextLanguage: SupportedLanguage) {
    setLanguage(nextLanguage);
    setCode(readDraft(userId, contestId, question.id, nextLanguage));
  }

  function handleCodeChange(nextValue: string | undefined) {
    const val = nextValue ?? "";
    setCode(val);
    const key = getDraftStorageKey(userId, contestId, question.id, language);
    try {
      window.localStorage.setItem(key, val);
    } catch {
      // Ignore storage quota issues cleanly
    }
  }

  function handleResetTemplate() {
    const starter = LANGUAGE_TEMPLATES[language];
    setCode(starter);
    const key = getDraftStorageKey(userId, contestId, question.id, language);
    try {
      window.localStorage.setItem(key, starter);
    } catch {
      // Ignore storage quota issues cleanly
    }
  }

  function handleFormatCode() {
    editorRef.current?.getAction("editor.action.formatDocument")?.run();
  }

  const handleRunCode = useCallback(async () => {
    if (expired || !code.trim()) return;
    const token = ++activeRunTokenRef.current;
    setOutputTab("output");
    setOutputState({ kind: "running_sample", status: "queued" });

    try {
      const response = await fetch("/api/submissions/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contestId,
          questionId: question.id,
          language,
          sourceCode: code,
        }),
      });
      const payload = (await response.json()) as {
        runId?: string;
        error?: string;
      };

      if (activeRunTokenRef.current !== token) return;

      if (!response.ok || !payload.runId) {
        setOutputState({
          kind: "error",
          message:
            payload.error || "Unable to run code against sample test cases.",
        });
        return;
      }

      for (let attempt = 0; attempt < 60; attempt++) {
        await new Promise((resolve) => window.setTimeout(resolve, 1000));
        if (activeRunTokenRef.current !== token) return;

        const poll = await fetch(`/api/submissions/run/${payload.runId}`, {
          cache: "no-store",
        });
        const current = (await poll.json()) as {
          status?: string;
          errorSummary?: string | null;
          results?: SampleRunCaseResult[];
          error?: string;
        };

        if (activeRunTokenRef.current !== token) return;

        if (!poll.ok) {
          setOutputState({
            kind: "error",
            message: current.error || "Could not retrieve sample run status.",
          });
          return;
        }

        const st = current.status || "queued";
        if (st === "queued" || st === "processing") {
          setOutputState({ kind: "running_sample", status: st });
          continue;
        }

        setOutputState({
          kind: "sample_result",
          status: st,
          errorSummary: current.errorSummary ?? null,
          results: current.results ?? [],
        });
        return;
      }

      setOutputState({
        kind: "error",
        message:
          "Sample execution timed out waiting for the background Judge0 worker.",
      });
    } catch {
      if (activeRunTokenRef.current !== token) return;
      setOutputState({
        kind: "error",
        message: "Network error while running sample tests.",
      });
    }
  }, [code, contestId, expired, language, question.id]);

  const handleSubmitAnswer = useCallback(async () => {
    if (expired || !code.trim()) return;
    const token = ++activeRunTokenRef.current;
    setOutputTab("output");
    setOutputState({ kind: "submitting" });

    try {
      const response = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contestId,
          questionId: question.id,
          language,
          sourceCode: code,
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        submissionId?: string;
      };

      if (activeRunTokenRef.current !== token) return;

      if (!response.ok || !payload.submissionId) {
        setOutputState({
          kind: "error",
          message: payload.error || "Unable to submit solution.",
        });
        return;
      }

      for (let attempt = 0; attempt < 90; attempt++) {
        await new Promise((resolve) => window.setTimeout(resolve, 1200));
        if (activeRunTokenRef.current !== token) return;

        const statusResponse = await fetch(
          `/api/submissions/${payload.submissionId}`,
          { cache: "no-store" },
        );
        const current = (await statusResponse.json()) as SubmissionSnapshot & {
          error?: string;
        };

        if (activeRunTokenRef.current !== token) return;

        if (!statusResponse.ok) {
          setOutputState({
            kind: "error",
            message: current.error || "Could not retrieve submission status.",
          });
          return;
        }

        setOutputState({ kind: "submitted", submission: current });
        if (!["queued", "processing"].includes(current.status)) {
          void loadHistory();
          router.refresh();
          return;
        }
      }

      setOutputState({
        kind: "error",
        message:
          "Evaluation is taking longer than expected. Check Submission History shortly.",
      });
    } catch {
      if (activeRunTokenRef.current !== token) return;
      setOutputState({
        kind: "error",
        message: "Network error while submitting answer.",
      });
    }
  }, [code, contestId, expired, language, loadHistory, question.id, router]);

  async function handleFinishCompetition() {
    setFinishing(true);
    setFinishError("");
    try {
      const response = await fetch(`/api/contests/${contestId}/finish`, {
        method: "POST",
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setFinishError(payload.error || "Unable to finish competition.");
        setFinishing(false);
        return;
      }
      setFinishOpen(false);
      router.push(`/contest/${contestId}`);
      router.refresh();
    } catch {
      setFinishError("Network error while finishing competition.");
      setFinishing(false);
    }
  }

  function handleBeforeMount(monaco: Monaco) {
    monaco.editor.defineTheme("codearena-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [
        { token: "comment", foreground: "6B7371", fontStyle: "italic" },
        { token: "keyword", foreground: "C7F36B" },
        { token: "string", foreground: "6ED6A2" },
        { token: "number", foreground: "F4C46A" },
      ],
      colors: {
        "editor.background": "#0B0D0E",
        "editor.foreground": "#F5F5F2",
        "editor.lineHighlightBackground": "#15191B",
        "editorLineNumber.foreground": "#5E6664",
        "editorLineNumber.activeForeground": "#C7F36B",
        "editorCursor.foreground": "#C7F36B",
        "editor.selectionBackground": "#293033",
        "editorIndentGuide.background1": "#1C2224",
      },
    });
  }

  function handleEditorMount(
    editorInstance: MonacoEditor.IStandaloneCodeEditor,
    monaco: Monaco,
  ) {
    editorRef.current = editorInstance;
    const saved = readDraft(userId, contestId, question.id, language);
    if (saved !== code) {
      setCode(saved);
    }
    editorInstance.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter,
      () => {
        void handleRunCode();
      },
    );
    editorInstance.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter,
      () => {
        void handleSubmitAnswer();
      },
    );
  }

  async function copySample(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  }

  const codeByteLength = new TextEncoder().encode(code).length;
  const overSizeLimit = codeByteLength > MAX_SOURCE_LENGTH;
  const isEvaluating =
    outputState.kind === "running_sample" ||
    outputState.kind === "submitting" ||
    (outputState.kind === "submitted" &&
      ["queued", "processing"].includes(outputState.submission.status));

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground lg:h-screen lg:overflow-hidden">
      {/* TOP HEADER */}
      <header className="shrink-0 border-b border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={`/contest/${contestId}`}
              className="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex size-8 items-center justify-center rounded-md border border-border bg-surface-elevated text-accent">
                <Code2 className="size-4" strokeWidth={1.75} />
              </span>
              <span className="hidden font-display text-sm font-medium text-foreground sm:inline">
                CodeArena
              </span>
            </Link>
            <span className="text-border">/</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">
                {contest.title}
              </p>
            </div>
            {participant?.track_title && (
              <Badge variant="outline" className="hidden md:inline-flex">
                {participant.track_title}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="hidden items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-muted-foreground sm:flex">
              <span>Solved</span>
              <strong className="font-medium tabular-nums text-foreground">
                {solvedCount}/{questions.length}
              </strong>
            </div>

            <ServerCountdown
              contestId={contestId}
              expiresAt={expiresAt}
              serverNowIso={serverNowIso}
              onServerExpired={() => setExpired(true)}
            />

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setFinishOpen(true)}
              disabled={expired}
            >
              <Flag className="size-3.5 text-accent" strokeWidth={1.5} />
              <span className="hidden sm:inline">Finish Competition</span>
              <span className="sm:hidden">Finish</span>
            </Button>
          </div>
        </div>

        {/* Mobile / Tablet Pane Switcher */}
        <div className="grid grid-cols-2 border-t border-border bg-background lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane("question")}
            className={cn(
              "border-b-2 py-2.5 text-xs font-medium transition-colors cursor-pointer",
              mobilePane === "question"
                ? "border-accent text-foreground"
                : "border-transparent text-muted-foreground",
            )}
          >
            Question {String(question.display_order).padStart(2, "0")}
          </button>
          <button
            type="button"
            onClick={() => setMobilePane("editor")}
            className={cn(
              "border-b-2 py-2.5 text-xs font-medium transition-colors cursor-pointer",
              mobilePane === "editor"
                ? "border-accent text-foreground"
                : "border-transparent text-muted-foreground",
            )}
          >
            Editor &amp; Output
          </button>
        </div>
      </header>

      {/* THREE-PANEL WORKSPACE */}
      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-12">
        {/* LEFT PANEL — QUESTION */}
        <aside
          className={cn(
            "flex min-h-0 flex-col border-b border-border bg-background lg:col-span-5 lg:border-b-0 lg:border-r",
            mobilePane === "question" ? "flex" : "hidden lg:flex",
          )}
        >
          <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {questions.map((q) => {
                const active = q.id === question.id;
                return (
                  <Link
                    key={q.id}
                    href={`/contest/${contestId}/question/${q.id}`}
                    className={cn(
                      "rounded px-2.5 py-1 font-mono text-xs transition-colors",
                      active
                        ? "bg-accent text-accent-foreground font-medium"
                        : q.solved
                          ? "border border-success/40 bg-success/10 text-success"
                          : "border border-border bg-background text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Q{q.display_order}
                  </Link>
                );
              })}
            </div>
            <Link
              href={`/contest/${contestId}`}
              className="font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              All questions
            </Link>
          </div>

          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
            <div className="space-y-3 border-b border-border pb-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-accent">
                  Question {String(question.display_order).padStart(2, "0")}
                </span>
                <Badge variant="outline">{question.difficulty}</Badge>
                <Badge variant="default">{question.marks} marks</Badge>
                <span className="font-mono text-xs text-muted-foreground">
                  {(question.execution_time_limit / 1000).toFixed(1)}s ·{" "}
                  {Math.round(question.memory_limit / 1024)} MB
                </span>
              </div>
              <h1 className="font-display text-2xl font-medium tracking-tight text-foreground">
                {question.title}
              </h1>
            </div>

            <div className="space-y-2">
              <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                Problem Statement
              </h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/95">
                {question.statement}
              </p>
            </div>

            {question.input_format && (
              <div className="space-y-1.5">
                <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Input Description
                </h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {question.input_format}
                </p>
              </div>
            )}

            {question.output_format && (
              <div className="space-y-1.5">
                <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Output Description
                </h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {question.output_format}
                </p>
              </div>
            )}

            {question.constraints && (
              <div className="space-y-1.5">
                <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Constraints
                </h2>
                <div className="rounded-md border border-border bg-surface px-3.5 py-2.5 font-mono text-xs leading-relaxed text-foreground">
                  {question.constraints}
                </div>
              </div>
            )}

            {question.samples.length > 0 && (
              <div className="space-y-3">
                <h2 className="font-mono text-xs uppercase tracking-wider text-muted-foreground">
                  Sample Test Cases
                </h2>
                {question.samples.map((sample, index) => (
                  <div
                    key={sample.id}
                    className="overflow-hidden rounded-md border border-border bg-surface"
                  >
                    <div className="flex items-center justify-between border-b border-border bg-surface-elevated/60 px-3.5 py-2">
                      <span className="font-mono text-xs font-medium text-foreground">
                        Sample {index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => copySample(sample.id, sample.input_data)}
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        {copiedId === sample.id ? (
                          <>
                            <Check className="size-3 text-success" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="size-3" />
                            <span>Copy input</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                      <div className="p-3.5">
                        <p className="mb-1 font-mono text-[11px] text-muted-foreground">
                          Sample Input
                        </p>
                        <pre className="whitespace-pre-wrap break-words font-mono text-xs text-foreground">
                          {sample.input_data}
                        </pre>
                      </div>
                      <div className="p-3.5">
                        <p className="mb-1 font-mono text-[11px] text-muted-foreground">
                          Sample Output
                        </p>
                        <pre className="whitespace-pre-wrap break-words font-mono text-xs text-foreground">
                          {sample.expected_output}
                        </pre>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border bg-surface px-4 py-3">
            {previousQuestionId ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/contest/${contestId}/question/${previousQuestionId}`}>
                  <ChevronLeft className="size-4" strokeWidth={1.5} />
                  <span>Previous</span>
                </Link>
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <ChevronLeft className="size-4" strokeWidth={1.5} />
                <span>Previous</span>
              </Button>
            )}

            <span className="font-mono text-xs text-muted-foreground">
              {question.display_order} / {questions.length}
            </span>

            {nextQuestionId ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={`/contest/${contestId}/question/${nextQuestionId}`}>
                  <span>Next</span>
                  <ChevronRight className="size-4" strokeWidth={1.5} />
                </Link>
              </Button>
            ) : (
              <Button variant="outline" size="sm" disabled>
                <span>Next</span>
                <ChevronRight className="size-4" strokeWidth={1.5} />
              </Button>
            )}
          </div>
        </aside>

        {/* RIGHT COLUMN: CENTER EDITOR + BOTTOM OUTPUT */}
        <section
          className={cn(
            "flex min-h-0 flex-1 flex-col lg:col-span-7",
            mobilePane === "editor" ? "flex" : "hidden lg:flex",
          )}
        >
          {/* CENTER PANEL — CODE EDITOR */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-32">
                <Select
                  value={language}
                  onValueChange={(value) =>
                    handleLanguageChange(value as SupportedLanguage)
                  }
                >
                  <SelectTrigger
                    className="h-8 font-mono text-xs"
                    aria-label="Programming language"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {LANGUAGES.map((lang) => (
                      <SelectItem
                        key={lang}
                        value={lang}
                        className="font-mono text-xs"
                      >
                        {lang}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
                Draft auto-saved locally
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleFormatCode}
                title="Format document (Shift+Alt+F)"
              >
                <Sparkles className="size-3.5" strokeWidth={1.5} />
                <span className="hidden sm:inline">Format</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetTemplate}
                title="Reset to starter template"
              >
                <RotateCcw className="size-3.5" strokeWidth={1.5} />
                <span className="hidden sm:inline">Reset</span>
              </Button>
            </div>
          </div>

          <div className="min-h-[340px] flex-1 bg-background">
            <MonacoEditorView
              height="100%"
              language={LANGUAGE_EDITOR_IDS[language]}
              theme="codearena-dark"
              beforeMount={handleBeforeMount}
              onMount={handleEditorMount}
              value={code}
              onChange={handleCodeChange}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                fontFamily: "var(--font-jetbrains-mono), monospace",
                lineNumbers: "on",
                automaticLayout: true,
                scrollBeyondLastLine: false,
                tabSize: 4,
                insertSpaces: true,
                wordWrap: "on",
                padding: { top: 14, bottom: 14 },
                readOnly: expired,
              }}
            />
          </div>

          {/* BOTTOM PANEL — OUTPUT */}
          <div className="flex shrink-0 flex-col border-t border-border bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setOutputTab("samples")}
                  className={cn(
                    "border-b-2 py-1 font-mono text-xs transition-colors cursor-pointer",
                    outputTab === "samples"
                      ? "border-accent text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  Sample Cases ({question.samples.length})
                </button>
                <button
                  type="button"
                  onClick={() => setOutputTab("output")}
                  className={cn(
                    "border-b-2 py-1 font-mono text-xs transition-colors cursor-pointer",
                    outputTab === "output"
                      ? "border-accent text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  Output &amp; Status
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOutputTab("history");
                    void loadHistory();
                  }}
                  className={cn(
                    "inline-flex items-center gap-1 border-b-2 py-1 font-mono text-xs transition-colors cursor-pointer",
                    outputTab === "history"
                      ? "border-accent text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  <History className="size-3" />
                  <span>Submissions</span>
                </button>
                <span
                  className={cn(
                    "hidden font-mono text-[11px] sm:inline",
                    overSizeLimit ? "text-error" : "text-muted-foreground",
                  )}
                >
                  {(codeByteLength / 1024).toFixed(1)} / 50 KB
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void handleRunCode()}
                  disabled={
                    expired || !code.trim() || overSizeLimit || isEvaluating
                  }
                  title="Run sample tests (Ctrl+Enter)"
                >
                  <Play className="size-3.5" strokeWidth={1.75} />
                  <span>Run Code</span>
                </Button>
                <Button
                  size="sm"
                  onClick={() => void handleSubmitAnswer()}
                  disabled={
                    expired || !code.trim() || overSizeLimit || isEvaluating
                  }
                  title="Submit answer (Ctrl+Shift+Enter)"
                >
                  <Send className="size-3.5" strokeWidth={1.75} />
                  <span>
                    {expired
                      ? "Time Expired"
                      : isEvaluating
                        ? "Evaluating…"
                        : "Submit Answer"}
                  </span>
                </Button>
              </div>
            </div>

            <div className="h-52 overflow-y-auto bg-background p-4 text-xs">
              {expired && (
                <div className="mb-3 flex items-center gap-2 rounded-md border border-error/30 bg-error/10 px-3 py-2 text-error">
                  <AlertTriangle className="size-4 shrink-0" />
                  <span>
                    Server confirmed contest timer expiry. Submissions are
                    disabled.
                  </span>
                </div>
              )}

              {outputTab === "samples" ? (
                question.samples.length === 0 ? (
                  <p className="text-muted-foreground">
                    No public sample test cases configured for this question.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {question.samples.map((sample, idx) => (
                      <div
                        key={sample.id}
                        className="rounded-md border border-border bg-surface p-3"
                      >
                        <p className="mb-1.5 font-mono text-[11px] text-accent">
                          Sample #{idx + 1}
                        </p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          stdin:
                        </p>
                        <pre className="mb-2 whitespace-pre-wrap font-mono text-xs text-foreground">
                          {sample.input_data}
                        </pre>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          expected stdout:
                        </p>
                        <pre className="whitespace-pre-wrap font-mono text-xs text-foreground">
                          {sample.expected_output}
                        </pre>
                      </div>
                    ))}
                  </div>
                )
              ) : outputTab === "history" ? (
                historyLoading ? (
                  <p className="font-mono text-muted-foreground">
                    Loading recent submissions…
                  </p>
                ) : history.length === 0 ? (
                  <p className="text-muted-foreground">
                    No submissions recorded for this question yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border rounded-md border border-border bg-surface">
                    {history.map((item) => {
                      const badge = statusBadge(item.status);
                      const passed =
                        item.passed_test_cases ?? item.passed_tests ?? 0;
                      const total =
                        item.total_test_cases ?? item.total_tests ?? 0;
                      return (
                        <div
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                        >
                          <div className="flex items-center gap-2.5">
                            <Badge variant={badge.variant}>{badge.label}</Badge>
                            <span className="font-mono text-foreground">
                              {item.language}
                            </span>
                            <span className="font-mono text-muted-foreground">
                              {passed}/{total} tests
                            </span>
                          </div>
                          <div className="flex items-center gap-3 font-mono text-muted-foreground">
                            <span className="text-foreground">
                              {item.score}/{item.max_score} pts
                            </span>
                            <span>
                              {new Date(item.created_at).toLocaleTimeString(
                                "en-IN",
                                {
                                  timeZone: "Asia/Kolkata",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                },
                              )}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : outputState.kind === "idle" ? (
                <div className="flex h-full flex-col justify-center gap-1.5 text-muted-foreground">
                  <p className="inline-flex items-center gap-2 font-mono text-foreground">
                    <Terminal className="size-3.5 text-accent" />
                    <span>Ready for execution</span>
                  </p>
                  <p>
                    Use{" "}
                    <kbd className="rounded border border-border px-1.5 py-0.5 font-mono text-[11px]">
                      Ctrl+Enter
                    </kbd>{" "}
                    to Run Code on sample cases or{" "}
                    <kbd className="rounded border border-border px-1.5 py-0.5 font-mono text-[11px]">
                      Ctrl+Shift+Enter
                    </kbd>{" "}
                    to Submit Answer against hidden tests.
                  </p>
                </div>
              ) : outputState.kind === "running_sample" ? (
                <p className="font-mono text-accent">
                  Running against sample test cases ({outputState.status})…
                </p>
              ) : outputState.kind === "sample_result" ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant={statusBadge(outputState.status).variant}>
                      {statusBadge(outputState.status).label}
                    </Badge>
                    <span className="font-mono text-muted-foreground">
                      Sample evaluation (ungraded)
                    </span>
                  </div>
                  {outputState.errorSummary && (
                    <pre className="whitespace-pre-wrap rounded border border-error/30 bg-error/10 p-2.5 font-mono text-error">
                      {outputState.errorSummary}
                    </pre>
                  )}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {outputState.results.map((res) => (
                      <div
                        key={res.sampleIndex}
                        className="rounded-md border border-border bg-surface p-3"
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-mono text-foreground">
                            Sample #{res.sampleIndex}
                          </span>
                          <Badge
                            variant={res.passed ? "success" : "error"}
                          >
                            {res.passed ? "Passed" : statusBadge(res.status).label}
                          </Badge>
                        </div>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          Your stdout:
                        </p>
                        <pre className="mb-2 whitespace-pre-wrap font-mono text-foreground">
                          {res.stdout || "(empty)"}
                        </pre>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          Expected stdout:
                        </p>
                        <pre className="whitespace-pre-wrap font-mono text-foreground">
                          {res.expectedOutput}
                        </pre>
                        {res.error && (
                          <p className="mt-2 font-mono text-[11px] text-error">
                            {res.error}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : outputState.kind === "submitting" ? (
                <p className="font-mono text-accent">
                  Queueing submission for Judge0 evaluation…
                </p>
              ) : outputState.kind === "error" ? (
                <div className="rounded-md border border-error/30 bg-error/10 p-3.5 text-error">
                  <p className="font-medium">{outputState.message}</p>
                </div>
              ) : (
                <div className="space-y-2.5 rounded-md border border-border bg-surface p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge
                      variant={statusBadge(outputState.submission.status).variant}
                    >
                      {statusBadge(outputState.submission.status).label}
                    </Badge>
                    <div className="flex items-center gap-3 font-mono text-muted-foreground">
                      <span>
                        {outputState.submission.passed_tests ?? 0}/
                        {outputState.submission.total_tests ?? 0} hidden tests
                      </span>
                      <strong className="text-foreground">
                        {outputState.submission.score} /{" "}
                        {outputState.submission.max_score} pts
                      </strong>
                    </div>
                  </div>

                  {(outputState.submission.execution_time != null ||
                    outputState.submission.memory_used != null) && (
                    <p className="font-mono text-[11px] text-muted-foreground">
                      Time:{" "}
                      {Number(
                        outputState.submission.execution_time || 0,
                      ).toFixed(3)}
                      s · Peak memory:{" "}
                      {Math.round(
                        Number(outputState.submission.memory_used || 0) / 1024,
                      )}{" "}
                      MB
                    </p>
                  )}

                  {outputState.submission.error_summary && (
                    <pre className="whitespace-pre-wrap rounded border border-error/30 bg-error/10 p-2.5 font-mono text-error">
                      {outputState.submission.error_summary}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Finish Confirmation Dialog */}
      <Dialog open={finishOpen} onOpenChange={setFinishOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Finish competition attempt?</DialogTitle>
            <DialogDescription>
              Once finished, your attempt will be locked and you will no longer
              be able to submit solutions for {contest.title}.
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-md border border-border bg-background px-3.5 py-2.5 font-mono text-xs text-muted-foreground">
            Current progress: {solvedCount} of {questions.length} questions
            solved.
          </p>
          {finishError && (
            <p className="text-xs text-error" role="alert">
              {finishError}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setFinishOpen(false)}
              disabled={finishing}
            >
              Continue coding
            </Button>
            <Button
              onClick={() => void handleFinishCompetition()}
              disabled={finishing}
            >
              {finishing ? "Finalizing…" : "Confirm & Finish"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
