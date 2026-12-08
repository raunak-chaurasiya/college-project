"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { loginSchema } from "@/lib/validation";

export function LoginForm({
  supabaseConfigured,
  nextPath,
  callbackError,
}: {
  supabaseConfigured: boolean;
  nextPath?: string;
  callbackError?: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState(
    callbackError
      ? "Email confirmation link expired or is invalid. Please sign in or request a new link."
      : "",
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setFieldErrors({});

    const parsed = loginSchema.safeParse({ email, password });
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
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...parsed.data,
          next: nextPath,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        redirectTo?: string;
      };

      if (!response.ok) {
        setFormError(data.error || "Invalid email or password.");
        setBusy(false);
        return;
      }

      router.push(data.redirectTo || "/profile");
      router.refresh();
    } catch {
      setFormError("Network error while signing in. Please try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <div className="mb-6 space-y-1.5">
        <h2 className="font-display text-xl font-medium tracking-tight text-foreground">
          Student &amp; faculty sign in
        </h2>
        <p className="text-sm text-muted-foreground">
          Use the email address registered for ITronix 2026.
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
            yet. Sign-in requires `.env.local` credentials.
          </span>
        </div>
      )}

      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <FormField
          label="Email address"
          htmlFor="login-email"
          required
          error={fieldErrors.email}
        >
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="student@college.edu"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField
          label="Password"
          htmlFor="login-password"
          required
          error={fieldErrors.password}
        >
          <div className="relative">
            <Input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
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

        {formError && (
          <p
            role="alert"
            className="rounded-md border border-error/30 bg-error/10 px-3.5 py-2.5 text-xs leading-relaxed text-error"
          >
            {formError}
          </p>
        )}

        <Button type="submit" className="w-full" size="lg" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          New to ITronix 2026?{" "}
          <Link
            href="/register"
            className="font-medium text-foreground underline underline-offset-4 hover:text-accent"
          >
            Register your student account
          </Link>
        </p>
      </form>
    </>
  );
}
