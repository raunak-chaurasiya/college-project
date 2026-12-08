import { redirect } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AuthShell } from "@/features/auth/auth-shell";
import { LoginForm } from "@/features/auth/login-form";
import {
  getOptionalSessionProfile,
  isSupabaseConfigured,
  sanitizeRedirectPath,
} from "@/lib/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();
  const { user } = await getOptionalSessionProfile();
  if (user) redirect(sanitizeRedirectPath(params.next));

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1">
        <AuthShell
          eyebrow="ITronix 2026 · Sign In"
          title="Return to your CodeArena session."
          subtitle="Sign in with your registered college email address to verify your academic profile and access your competition session."
        >
          <LoginForm
            supabaseConfigured={configured}
            nextPath={params.next ? sanitizeRedirectPath(params.next) : undefined}
            callbackError={params.error === "verification_failed"}
          />
        </AuthShell>
      </main>
      <SiteFooter />
    </div>
  );
}
