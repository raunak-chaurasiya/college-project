"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DIVISIONS,
  PROGRAMS,
  STUDY_YEARS,
  type AcademicYear,
  type SupportedProgram,
} from "@/lib/constants";
import { registerSchema } from "@/lib/validation";

export function RegisterForm({
  supabaseConfigured,
}: {
  supabaseConfigured: boolean;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [program, setProgram] = useState<SupportedProgram | "">("");
  const [academicYear, setAcademicYear] = useState<AcademicYear | "">("");
  const [divisionChoice, setDivisionChoice] = useState<string>("");
  const [customDivision, setCustomDivision] = useState("");
  const [acceptedRules, setAcceptedRules] = useState(false);

  const [rulesOpen, setRulesOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  function handleProgramChange(value: string) {
    const selected = value as SupportedProgram;
    setProgram(selected);
    // Suggest FY when BSc CS / BSc IT is selected and year hasn't been picked yet.
    if (
      !academicYear &&
      (selected === "BSc Computer Science" || selected === "BSc IT")
    ) {
      setAcademicYear("FY");
    }
    setFieldErrors((prev) => ({ ...prev, program: "" }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setNotice("");
    setFieldErrors({});

    const resolvedDivision =
      divisionChoice === "Other" ? customDivision.trim() : divisionChoice;

    const payload = {
      full_name: fullName,
      student_number: studentNumber,
      email,
      password,
      confirm_password: confirmPassword,
      program,
      academic_year: academicYear,
      division: resolvedDivision,
      accepted_rules: acceptedRules,
    };

    const parsed = registerSchema.safeParse(payload);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || "form");
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json()) as {
        error?: string;
        fieldErrors?: Record<string, string>;
        requiresEmailConfirmation?: boolean;
        redirectTo?: string;
      };

      if (!response.ok) {
        if (data.fieldErrors) setFieldErrors(data.fieldErrors);
        setFormError(data.error || "Unable to complete registration.");
        setBusy(false);
        return;
      }

      if (data.requiresEmailConfirmation) {
        setNotice(
          "Registration received. Check your email inbox to confirm your account, then sign in.",
        );
        setBusy(false);
        return;
      }

      router.push(data.redirectTo || "/profile");
      router.refresh();
    } catch {
      setFormError("Network error while registering. Please try again.");
      setBusy(false);
    }
  }

  const isCommerce = program === "B.Com";

  return (
    <>
      <div className="mb-6 space-y-1.5">
        <h2 className="font-display text-xl font-medium tracking-tight text-foreground">
          Create student account
        </h2>
        <p className="text-sm text-muted-foreground">
          Enter your college details to register for ITronix 2026.
        </p>
      </div>

      {!supabaseConfigured && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-md border border-warning/30 bg-warning/10 p-3 text-xs leading-relaxed text-warning"
        >
          <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} />
          <span>
            Supabase environment variables are not configured in this workspace
            yet. Form validation runs locally; account creation activates once
            `.env.local` is connected.
          </span>
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Full name"
            htmlFor="full_name"
            required
            error={fieldErrors.full_name}
          >
            <Input
              id="full_name"
              name="full_name"
              autoComplete="name"
              placeholder="Aditi Sharma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </FormField>

          <FormField
            label="College roll number / PRN"
            htmlFor="student_number"
            required
            error={fieldErrors.student_number}
          >
            <Input
              id="student_number"
              name="student_number"
              placeholder="ITR2026-042"
              value={studentNumber}
              onChange={(e) => setStudentNumber(e.target.value)}
            />
          </FormField>
        </div>

        <FormField
          label="Email address"
          htmlFor="email"
          required
          error={fieldErrors.email}
        >
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="student@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <FormField
            label="Course"
            htmlFor="program"
            required
            error={fieldErrors.program}
          >
            <Select value={program} onValueChange={handleProgramChange}>
              <SelectTrigger id="program" aria-label="Course">
                <SelectValue placeholder="Select course" />
              </SelectTrigger>
              <SelectContent>
                {PROGRAMS.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            label="Academic year"
            htmlFor="academic_year"
            required
            error={fieldErrors.academic_year}
          >
            <Select
              value={academicYear}
              onValueChange={(value) => {
                setAcademicYear(value as AcademicYear);
                setFieldErrors((prev) => ({ ...prev, academic_year: "" }));
              }}
            >
              <SelectTrigger id="academic_year" aria-label="Academic year">
                <SelectValue placeholder="Select year" />
              </SelectTrigger>
              <SelectContent>
                {STUDY_YEARS.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField
            label="Division"
            htmlFor="division"
            required
            error={divisionChoice !== "Other" ? fieldErrors.division : undefined}
          >
            <Select
              value={divisionChoice}
              onValueChange={(value) => {
                setDivisionChoice(value);
                setFieldErrors((prev) => ({ ...prev, division: "" }));
              }}
            >
              <SelectTrigger id="division" aria-label="Division">
                <SelectValue placeholder="Select division" />
              </SelectTrigger>
              <SelectContent>
                {DIVISIONS.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
        </div>

        {divisionChoice === "Other" && (
          <FormField
            label="Specify division"
            htmlFor="custom_division"
            required
            error={fieldErrors.division}
          >
            <Input
              id="custom_division"
              name="custom_division"
              placeholder="e.g. E or Morning"
              value={customDivision}
              onChange={(e) => setCustomDivision(e.target.value)}
            />
          </FormField>
        )}

        {program && (
          <div className="rounded-md border border-border bg-background px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
            {isCommerce ? (
              <span>
                <strong className="font-medium text-foreground">
                  Commerce students welcome:
                </strong>{" "}
                No prior programming contest background is required. You can
                choose the Beginner Track when the competition opens.
              </span>
            ) : (
              <span>
                <strong className="font-medium text-foreground">
                  Track choice stays open:
                </strong>{" "}
                You will select Beginner or Advanced inside the contest lobby
                before starting your 60-minute timer.
              </span>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Password"
            htmlFor="password"
            hint="At least 8 characters"
            required
            error={fieldErrors.password}
          >
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                placeholder="Minimum 8 characters"
                className="pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="size-4" strokeWidth={1.5} />
                ) : (
                  <Eye className="size-4" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </FormField>

          <FormField
            label="Confirm password"
            htmlFor="confirm_password"
            required
            error={fieldErrors.confirm_password}
          >
            <Input
              id="confirm_password"
              name="confirm_password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </FormField>
        </div>

        <div className="space-y-1.5 pt-1">
          <label className="flex items-start gap-2.5 text-sm text-muted-foreground cursor-pointer">
            <input
              type="checkbox"
              name="accepted_rules"
              checked={acceptedRules}
              onChange={(e) => {
                setAcceptedRules(e.target.checked);
                setFieldErrors((prev) => ({ ...prev, accepted_rules: "" }));
              }}
              className="mt-0.5 size-4 rounded border-border bg-background accent-[#C7F36B] cursor-pointer"
            />
            <span className="leading-snug">
              I agree to abide by the{" "}
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                className="font-medium text-foreground underline underline-offset-4 hover:text-accent cursor-pointer"
              >
                ITronix 2026 competition rules
              </button>{" "}
              and submit only my own work.
            </span>
          </label>
          {fieldErrors.accepted_rules && (
            <p className="text-xs text-error" role="alert">
              {fieldErrors.accepted_rules}
            </p>
          )}
        </div>

        {formError && (
          <p
            role="alert"
            className="rounded-md border border-error/30 bg-error/10 px-3.5 py-2.5 text-xs leading-relaxed text-error"
          >
            {formError}
          </p>
        )}

        {notice && (
          <p
            role="status"
            className="rounded-md border border-success/30 bg-success/10 px-3.5 py-2.5 text-xs leading-relaxed text-success"
          >
            {notice}
          </p>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={busy}>
          {busy ? "Creating student account…" : "Create student account"}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          Already registered?{" "}
          <Link
            href="/login"
            className="font-medium text-foreground underline underline-offset-4 hover:text-accent"
          >
            Sign in to your account
          </Link>
        </p>
      </form>

      <Dialog open={rulesOpen} onOpenChange={setRulesOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>ITronix 2026 Competition Rules</DialogTitle>
            <DialogDescription>
              Standard academic integrity and platform rules for all tracks.
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
            <li>• One account per student using your verified college roll number / PRN.</li>
            <li>• Personal 60-minute timer runs strictly on server timestamps.</li>
            <li>• Track selection (Beginner or Advanced) locks once you press Start.</li>
            <li>• Solutions must be written individually without external collaboration.</li>
            <li>• Faculty administrators review final submissions before publishing results.</li>
          </ul>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRulesOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
