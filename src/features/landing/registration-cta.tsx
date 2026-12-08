import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function RegistrationCtaButtons({
  primaryLabel = "Register for ITronix 2026",
  secondaryLabel = "Explore tracks",
  secondaryHref = "#tracks",
}: {
  primaryLabel?: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="lg" asChild>
        <Link href="/register">
          <span>{primaryLabel}</span>
          <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </Button>
      <Button variant="outline" size="lg" asChild>
        <a href={secondaryHref}>{secondaryLabel}</a>
      </Button>
    </div>
  );
}
