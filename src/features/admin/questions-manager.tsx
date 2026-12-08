"use client";

import { useState, type FormEvent } from "react";
import { Lock, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  AdminContest,
  AdminQuestion,
  AdminTestCase,
} from "@/features/admin/admin-types";
import type { QuestionDifficulty, TrackName } from "@/types/database";

const DEFAULT_SAMPLES: AdminTestCase[] = [
  { input_data: "10 20\n", expected_output: "30\n", is_sample: true, points: 0 },
];

const DEFAULT_HIDDEN: AdminTestCase[] = [
  { input_data: "-5 12\n", expected_output: "7\n", is_sample: false, points: 1 },
  { input_data: "0 0\n", expected_output: "0\n", is_sample: false, points: 1 },
];

export function QuestionsManager({
  contest,
  questions,
  onSaved,
}: {
  contest: AdminContest | null;
  questions: AdminQuestion[];
  onSaved: () => Promise<void>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [trackName, setTrackName] = useState<TrackName>("beginner");
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>("easy");
  const [marks, setMarks] = useState("10");
  const [timeLimit, setTimeLimit] = useState("2000");
  const [memoryLimit, setMemoryLimit] = useState("256000");
  const [statement, setStatement] = useState("");
  const [inputFormat, setInputFormat] = useState("");
  const [outputFormat, setOutputFormat] = useState("");
  const [constraints, setConstraints] = useState("");
  const [sampleCases, setSampleCases] =
    useState<AdminTestCase[]>(DEFAULT_SAMPLES);
  const [hiddenCases, setHiddenCases] =
    useState<AdminTestCase[]>(DEFAULT_HIDDEN);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  if (!contest) {
    return (
      <EmptyState
        title="Select or create a competition first"
        description="Questions are assigned to a competition's Beginner or Advanced track."
      />
    );
  }

  function resetToCreate() {
    setEditingId(null);
    setTitle("");
    setTrackName(contest?.tracks[0]?.name || "beginner");
    setDifficulty("easy");
    setMarks("10");
    setTimeLimit("2000");
    setMemoryLimit("256000");
    setStatement("");
    setInputFormat("");
    setOutputFormat("");
    setConstraints("");
    setSampleCases(DEFAULT_SAMPLES);
    setHiddenCases(DEFAULT_HIDDEN);
    setError("");
    setSuccess("");
  }

  function loadForEdit(q: AdminQuestion) {
    setEditingId(q.id);
    setTitle(q.title);
    setTrackName(q.track_name);
    setDifficulty(q.difficulty);
    setMarks(String(q.marks));
    setTimeLimit(String(q.execution_time_limit));
    setMemoryLimit(String(q.memory_limit));
    setStatement(q.statement);
    setInputFormat(q.input_format);
    setOutputFormat(q.output_format);
    setConstraints(q.constraints);
    const samples = q.test_cases.filter((tc) => tc.is_sample);
    const hidden = q.test_cases.filter((tc) => !tc.is_sample);
    setSampleCases(samples.length ? samples : DEFAULT_SAMPLES);
    setHiddenCases(hidden.length ? hidden : DEFAULT_HIDDEN);
    setError("");
    setSuccess("");
  }

  async function handleDelete(questionId: string) {
    if (!contest) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(
        `/api/admin/questions?questionId=${questionId}`,
        { method: "DELETE" },
      );
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Unable to delete question.");
      } else {
        if (editingId === questionId) resetToCreate();
        setSuccess("Question deleted.");
        await onSaved();
      }
    } catch {
      setError("Network error while deleting question.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!contest) return;
    setBusy(true);
    setError("");
    setSuccess("");

    const allCases = [
      ...sampleCases.map((tc) => ({
        input_data: tc.input_data,
        expected_output: tc.expected_output,
        is_sample: true,
        points: 0,
      })),
      ...hiddenCases.map((tc) => ({
        input_data: tc.input_data,
        expected_output: tc.expected_output,
        is_sample: false,
        points: Math.max(1, Number(tc.points) || 1),
      })),
    ];

    try {
      const response = await fetch("/api/admin/questions", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { question_id: editingId } : {}),
          contest_id: contest.id,
          track_name: trackName,
          title,
          statement,
          difficulty,
          marks: Number(marks) || 10,
          execution_time_limit: Number(timeLimit) || 2000,
          memory_limit: Number(memoryLimit) || 256000,
          input_format: inputFormat,
          output_format: outputFormat,
          constraints,
          test_cases: allCases,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error || "Unable to save question.");
        setBusy(false);
        return;
      }

      setSuccess(
        editingId
          ? "Question and private hidden test cases updated."
          : "Question created and assigned to track.",
      );
      if (!editingId) resetToCreate();
      await onSaved();
    } catch {
      setError("Network error while saving question.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Existing Question Bank */}
      <Card className="lg:col-span-5">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border pb-4">
          <CardTitle className="text-base">
            Question Bank ({questions.length})
          </CardTitle>
          <Button size="sm" onClick={resetToCreate}>
            New Question
          </Button>
        </CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {questions.length === 0 ? (
            <p className="p-5 text-sm text-muted-foreground">
              No questions added to {contest.title} yet.
            </p>
          ) : (
            questions.map((q) => {
              const sampleCount = q.test_cases.filter((tc) => tc.is_sample).length;
              const hiddenCount = q.test_cases.filter((tc) => !tc.is_sample).length;
              const active = editingId === q.id;
              return (
                <div
                  key={q.id}
                  className={`flex items-start justify-between gap-3 px-5 py-4 ${
                    active ? "bg-surface-elevated" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => loadForEdit(q)}
                    className="min-w-0 flex-1 space-y-1 text-left cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant={
                          q.track_name === "beginner" ? "accent" : "outline"
                        }
                      >
                        {q.track_name}
                      </Badge>
                      <span className="font-mono text-xs text-muted-foreground">
                        #{q.display_order} · {q.difficulty} · {q.marks} pts
                      </span>
                    </div>
                    <p className="truncate text-sm font-medium text-foreground">
                      {q.title}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground">
                      {sampleCount} sample · {hiddenCount} hidden ·{" "}
                      {(q.execution_time_limit / 1000).toFixed(1)}s /{" "}
                      {Math.round(q.memory_limit / 1024)} MB
                    </p>
                  </button>

                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${q.title}`}
                    onClick={() => void handleDelete(q.id)}
                    disabled={busy}
                  >
                    <Trash2 className="size-4 text-muted-foreground hover:text-error" />
                  </Button>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Question Creation / Edit Form */}
      <Card className="lg:col-span-7">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle className="text-base">
            {editingId ? "Edit Question" : "Create Question"}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          <form className="space-y-5" onSubmit={handleSubmit}>
            <FormField label="Question title" htmlFor="q-title" required>
              <Input
                id="q-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Maximum Contiguous Subarray Sum"
                required
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField label="Track" htmlFor="q-track" required>
                <Select
                  value={trackName}
                  onValueChange={(v) => setTrackName(v as TrackName)}
                >
                  <SelectTrigger id="q-track">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="beginner">Beginner Track</SelectItem>
                    <SelectItem value="advanced">Advanced Track</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Difficulty" htmlFor="q-difficulty" required>
                <Select
                  value={difficulty}
                  onValueChange={(v) => setDifficulty(v as QuestionDifficulty)}
                >
                  <SelectTrigger id="q-difficulty">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="easy">Easy</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="hard">Hard</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>

              <FormField label="Maximum marks" htmlFor="q-marks" required>
                <Input
                  id="q-marks"
                  type="number"
                  min={1}
                  max={500}
                  value={marks}
                  onChange={(e) => setMarks(e.target.value)}
                  required
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Execution time limit (ms)"
                htmlFor="q-time"
                hint="500–15000 ms (e.g. 2000 = 2s)"
                required
              >
                <Input
                  id="q-time"
                  type="number"
                  min={500}
                  max={15000}
                  value={timeLimit}
                  onChange={(e) => setTimeLimit(e.target.value)}
                  required
                />
              </FormField>
              <FormField
                label="Memory limit (KB)"
                htmlFor="q-memory"
                hint="16384–524288 KB (e.g. 256000 ≈ 256 MB)"
                required
              >
                <Input
                  id="q-memory"
                  type="number"
                  min={16384}
                  max={524288}
                  value={memoryLimit}
                  onChange={(e) => setMemoryLimit(e.target.value)}
                  required
                />
              </FormField>
            </div>

            <FormField label="Description" htmlFor="q-statement" required>
              <textarea
                id="q-statement"
                rows={4}
                value={statement}
                onChange={(e) => setStatement(e.target.value)}
                placeholder="Clear problem statement for participants."
                required
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:border-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
              />
            </FormField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Input format" htmlFor="q-input">
                <textarea
                  id="q-input"
                  rows={2}
                  value={inputFormat}
                  onChange={(e) => setInputFormat(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:border-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
                />
              </FormField>
              <FormField label="Output format" htmlFor="q-output">
                <textarea
                  id="q-output"
                  rows={2}
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:border-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
                />
              </FormField>
            </div>

            <FormField label="Constraints" htmlFor="q-constraints">
              <Input
                id="q-constraints"
                value={constraints}
                onChange={(e) => setConstraints(e.target.value)}
                placeholder="e.g. 1 <= N <= 100000"
              />
            </FormField>

            {/* Sample Test Cases */}
            <div className="space-y-3 rounded-md border border-border bg-background p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Sample Test Cases
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Visible to track participants inside the coding workspace.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setSampleCases((prev) => [
                      ...prev,
                      {
                        input_data: "",
                        expected_output: "",
                        is_sample: true,
                        points: 0,
                      },
                    ])
                  }
                >
                  <Plus className="size-3.5" />
                  <span>Add Sample</span>
                </Button>
              </div>

              {sampleCases.map((tc, idx) => (
                <div
                  key={`sample-${idx}`}
                  className="grid grid-cols-1 gap-3 rounded border border-border bg-surface p-3 sm:grid-cols-2"
                >
                  <FormField label={`Sample #${idx + 1} Input`}>
                    <textarea
                      rows={2}
                      value={tc.input_data}
                      onChange={(e) =>
                        setSampleCases((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, input_data: e.target.value } : row,
                          ),
                        )
                      }
                      className="w-full rounded border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground"
                    />
                  </FormField>
                  <FormField label={`Sample #${idx + 1} Expected Output`}>
                    <div className="flex gap-2">
                      <textarea
                        rows={2}
                        value={tc.expected_output}
                        onChange={(e) =>
                          setSampleCases((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, expected_output: e.target.value }
                                : row,
                            ),
                          )
                        }
                        className="w-full rounded border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground"
                      />
                      {sampleCases.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setSampleCases((prev) =>
                              prev.filter((_, i) => i !== idx),
                            )
                          }
                        >
                          <Trash2 className="size-3.5 text-muted-foreground" />
                        </Button>
                      )}
                    </div>
                  </FormField>
                </div>
              ))}
            </div>

            {/* Private Hidden Test Cases */}
            <div className="space-y-3 rounded-md border border-border bg-background p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                    <Lock className="size-3.5 text-accent" />
                    <span>Private Hidden Test Cases</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Stored server-side only; RLS blocks all student access.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setHiddenCases((prev) => [
                      ...prev,
                      {
                        input_data: "",
                        expected_output: "",
                        is_sample: false,
                        points: 1,
                      },
                    ])
                  }
                >
                  <Plus className="size-3.5" />
                  <span>Add Hidden Case</span>
                </Button>
              </div>

              {hiddenCases.map((tc, idx) => (
                <div
                  key={`hidden-${idx}`}
                  className="grid grid-cols-1 gap-3 rounded border border-border bg-surface p-3 sm:grid-cols-12"
                >
                  <div className="sm:col-span-5">
                    <FormField label={`Hidden #${idx + 1} Input`}>
                      <textarea
                        rows={2}
                        value={tc.input_data}
                        onChange={(e) =>
                          setHiddenCases((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, input_data: e.target.value }
                                : row,
                            ),
                          )
                        }
                        className="w-full rounded border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground"
                      />
                    </FormField>
                  </div>
                  <div className="sm:col-span-5">
                    <FormField label={`Hidden #${idx + 1} Output`}>
                      <textarea
                        rows={2}
                        value={tc.expected_output}
                        onChange={(e) =>
                          setHiddenCases((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, expected_output: e.target.value }
                                : row,
                            ),
                          )
                        }
                        className="w-full rounded border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground"
                      />
                    </FormField>
                  </div>
                  <div className="flex items-end gap-1.5 sm:col-span-2">
                    <FormField label="Weight">
                      <Input
                        type="number"
                        min={1}
                        max={100}
                        value={tc.points}
                        onChange={(e) =>
                          setHiddenCases((prev) =>
                            prev.map((row, i) =>
                              i === idx
                                ? { ...row, points: Number(e.target.value) || 1 }
                                : row,
                            ),
                          )
                        }
                        className="h-9 font-mono text-xs"
                      />
                    </FormField>
                    {hiddenCases.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setHiddenCases((prev) =>
                            prev.filter((_, i) => i !== idx),
                          )
                        }
                      >
                        <Trash2 className="size-3.5 text-muted-foreground" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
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
                : editingId
                  ? "Update Question"
                  : "Save Question"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
