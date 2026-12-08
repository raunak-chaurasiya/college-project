import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/site-header";
import { LoadingState, Skeleton } from "@/components/ui/loading-state";

export default function DashboardLoading() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader signedIn />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-10 sm:px-6 lg:px-8">
        <div className="space-y-4 border-b border-border pb-8">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-9 w-72" />
          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        </div>
        <LoadingState
          label="Loading your dashboard"
          description="Fetching your academic profile, contest registrations, and tracks."
        />
      </main>
      <SiteFooter />
    </div>
  );
}
