import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/site-header";
import { LeaderboardView } from "@/features/leaderboard/leaderboard-view";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage({
  params,
}: {
  params: Promise<{ contestId: string }>;
}) {
  const { contestId } = await params;
  const { supabase, user } = await requireUser();

  const [{ data: contest }, { data: profile }] = await Promise.all([
    supabase
      .from("contests")
      .select("id,title")
      .eq("id", contestId)
      .maybeSingle(),
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
  ]);

  if (!contest) notFound();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader signedIn admin={profile?.role === "admin"} />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <div className="space-y-2 border-b border-border pb-6">
          <Link
            href={`/contest/${contestId}`}
            className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.5} />
            <span>Back to Contest Lobby</span>
          </Link>
          <p className="font-mono text-xs text-accent">
            Track Rankings &amp; Results
          </p>
          <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
            {contest.title}
          </h1>
        </div>

        <LeaderboardView contestId={contestId} />
      </main>
      <SiteFooter />
    </div>
  );
}
