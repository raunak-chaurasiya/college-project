"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <div className="w-full max-w-md space-y-5 rounded-lg border border-border bg-surface p-6 text-center">
        <div className="mx-auto flex size-10 items-center justify-center rounded-md border border-error/30 bg-error/10 text-error">
          <AlertTriangle className="size-5" strokeWidth={1.5} />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-xl font-medium text-foreground">
            Unable to load student dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            There was a problem retrieving your competition data. Try reloading
            or return to your profile.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Button onClick={reset}>
            <RotateCcw className="size-4" strokeWidth={1.5} />
            <span>Retry</span>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/profile">Open Profile</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
