import Link from "next/link";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { ProfilePanel } from "@/features/auth/profile-panel";
import { requireRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const { profile } = await requireRole(["student", "admin"]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader signedIn admin={profile.role === "admin"} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <p className="font-mono text-xs text-accent">Account &amp; Profile</p>
            <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
              Student profile
            </h1>
            <p className="text-sm text-muted-foreground">
              Your session is active. Review your verified college registration
              details below.
            </p>
          </div>
          <Button asChild>
            <Link href="/dashboard">Open Student Dashboard</Link>
          </Button>
        </div>

        <ProfilePanel initialProfile={profile} />
      </main>
      <SiteFooter />
    </div>
  );
}
