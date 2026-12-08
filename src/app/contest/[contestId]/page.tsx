import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { ContestLobbyView } from "@/features/workspace/contest-lobby-view";
import { getContestLobbyData } from "@/features/workspace/workspace-data";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function ContestPage({
  params,
}: {
  params: Promise<{ contestId: string }>;
}) {
  const { contestId } = await params;
  const { supabase, user } = await requireUser();
  const data = await getContestLobbyData(supabase, contestId, user.id);

  if (!data) notFound();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader signedIn admin={data.role === "admin"} />
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" strokeWidth={1.5} />
              <span>Back to Student Dashboard</span>
            </Link>
            <h1 className="font-display text-3xl font-medium tracking-tight text-foreground">
              {data.contest.title}
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              {data.contest.description ||
                "Timed coding competition across Beginner and Advanced tracks."}
            </p>
          </div>
          <Badge variant={data.contest.status === "live" ? "success" : "outline"}>
            {data.contest.status}
          </Badge>
        </div>

        <ContestLobbyView data={data} />
      </main>
      <SiteFooter />
    </div>
  );
}
