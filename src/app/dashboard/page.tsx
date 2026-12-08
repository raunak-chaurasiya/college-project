import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ContestParticipationPanel } from "@/features/dashboard/contest-participation-panel";
import { getStudentDashboardData } from "@/features/dashboard/dashboard-data";
import { ParticipationHistory } from "@/features/dashboard/participation-history";
import { WelcomeHeader } from "@/features/dashboard/welcome-header";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { supabase, user } = await requireUser();
  const data = await getStudentDashboardData(supabase, user.id, user.email);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader signedIn admin={data.profile.role === "admin"} />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-10 sm:px-6 lg:px-8">
        <WelcomeHeader profile={data.profile} />
        <ContestParticipationPanel
          liveContests={data.liveContests}
          serverNowIso={data.serverNowIso}
        />
        <ParticipationHistory
          upcomingContests={data.upcomingContests}
          pastContests={data.pastContests}
        />
      </main>
      <SiteFooter />
    </div>
  );
}
