import Link from "next/link";
import { ShieldCheck, UserCog } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DashboardProfile } from "@/features/dashboard/dashboard-data";

export function WelcomeHeader({ profile }: { profile: DashboardProfile }) {
  return (
    <section className="space-y-6 border-b border-border pb-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">ITronix 2026</Badge>
            <span className="font-mono text-xs text-muted-foreground">
              Student Dashboard
            </span>
          </div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
            Welcome, {profile.full_name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Review your verified academic profile, choose your competition
            track, and enter live ITronix coding rounds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" size="sm" asChild>
            <Link href="/profile">
              <UserCog className="size-4" strokeWidth={1.5} aria-hidden="true" />
              <span>Manage Profile</span>
            </Link>
          </Button>
          {profile.role === "admin" && (
            <Button variant="secondary" size="sm" asChild>
              <Link href="/admin">
                <ShieldCheck
                  className="size-4 text-accent"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>Faculty Admin</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-surface px-4 py-3.5">
          <p className="font-mono text-[11px] text-muted-foreground">
            Roll Number / PRN
          </p>
          <p className="mt-1 font-mono text-sm font-medium text-foreground">
            {profile.student_number || "Not assigned"}
          </p>
        </div>
        <div className="bg-surface px-4 py-3.5">
          <p className="font-mono text-[11px] text-muted-foreground">
            Course &amp; Academic Year
          </p>
          <p className="mt-1 text-sm font-medium text-foreground">
            {profile.academic_year} · {profile.program}
          </p>
        </div>
        <div className="bg-surface px-4 py-3.5">
          <p className="font-mono text-[11px] text-muted-foreground">
            Division
          </p>
          <p className="mt-1 font-mono text-sm font-medium text-foreground">
            {profile.division || "—"}
          </p>
        </div>
        <div className="bg-surface px-4 py-3.5">
          <p className="font-mono text-[11px] text-muted-foreground">
            Registered Email
          </p>
          <p className="mt-1 truncate font-mono text-xs text-foreground">
            {profile.email}
          </p>
        </div>
      </div>
    </section>
  );
}
