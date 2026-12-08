import { redirect } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AuthShell } from "@/features/auth/auth-shell";
import { RegisterForm } from "@/features/auth/register-form";
import { getOptionalSessionProfile, isSupabaseConfigured } from "@/lib/auth";

export default async function RegisterPage() {
  const configured = isSupabaseConfigured();
  const { user } = await getOptionalSessionProfile();
  if (user) redirect("/profile");

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1">
        <AuthShell
          eyebrow="ITronix 2026 · Student Registration"
          title="Enter the CodeArena challenge."
          subtitle="Register once with your college roll number or PRN. Students from B.Com, BCA, BSc Computer Science, and BSc IT are equally welcome."
        >
          <RegisterForm supabaseConfigured={configured} />
        </AuthShell>
      </main>
      <SiteFooter />
    </div>
  );
}
