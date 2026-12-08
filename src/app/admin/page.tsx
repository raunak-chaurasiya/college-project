import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AdminConsole } from "@/features/admin/admin-console";
import type { AdminContest } from "@/features/admin/admin-types";
import { requireAdminPage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const { adminDb, profile } = await requireAdminPage();

  const [{ data: contests }, { data: tracks }, { data: participants }] =
    await Promise.all([
      adminDb
        .from("contests")
        .select(
          "id,title,slug,description,start_at,end_at,duration_minutes,status,registration_open,results_frozen,results_frozen_at,is_common_final_round,created_at",
        )
        .order("created_at", { ascending: false }),
      adminDb.from("tracks").select("id,contest_id,name,title,description"),
      adminDb.from("contest_participants").select("contest_id,started_at"),
    ]);

  const initialContests: AdminContest[] = (contests || []).map((contest) => {
    const contestTracks = (tracks || []).filter(
      (t) => t.contest_id === contest.id,
    );
    const contestParticipants = (participants || []).filter(
      (p) => p.contest_id === contest.id,
    );
    return {
      ...contest,
      tracks: contestTracks,
      participant_count: contestParticipants.length,
      started_count: contestParticipants.filter((p) => Boolean(p.started_at))
        .length,
    };
  });

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader signedIn admin />
      <main className="flex-1">
        <AdminConsole
          adminName={profile.full_name || "Administrator"}
          initialContests={initialContests}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
