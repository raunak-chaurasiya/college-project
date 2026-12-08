import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/site-header";
import { LoadingState } from "@/components/ui/loading-state";

export default function LeaderboardLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader signedIn />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <LoadingState
          label="Loading competition standings"
          description="Fetching Beginner and Advanced track rankings."
        />
      </main>
      <SiteFooter />
    </div>
  );
}
