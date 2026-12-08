import type { ReactNode } from "react";
import { CheckCircle2, Clock, Code2, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const HIGHLIGHTS = [
  {
    icon: Clock,
    title: "60-minute server-timed attempt",
    detail:
      "Your personal countdown begins only when you start the contest.",
  },
  {
    icon: CheckCircle2,
    title: "All streams welcome",
    detail:
      "Open to B.Com, BCA, BSc Computer Science, and BSc IT across FY, SY, and TY.",
  },
  {
    icon: ShieldCheck,
    title: "Choice of Beginner or Advanced",
    detail:
      "No prior competitive coding experience is required to register.",
  },
] as const;

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-14">
      <aside className="flex flex-col justify-between rounded-lg border border-border bg-surface p-6 sm:p-8 lg:col-span-5">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-md border border-border bg-surface-elevated text-accent">
              <Code2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="font-display text-sm font-medium text-foreground">
              CodeArena
            </span>
            <Badge variant="accent">ITronix 2026</Badge>
          </div>

          <div className="space-y-3">
            <p className="font-mono text-xs text-accent">{eyebrow}</p>
            <h1 className="font-display text-2xl font-medium leading-tight tracking-tight text-foreground sm:text-3xl">
              {title}
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {subtitle}
            </p>
          </div>

          <ul className="space-y-4 border-t border-border pt-6">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3">
                  <Icon
                    className="mt-0.5 size-4 shrink-0 text-accent"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-foreground">
                      {item.title}
                    </p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {item.detail}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="mt-8 border-t border-border pt-5 font-mono text-xs text-muted-foreground">
          Supported languages: C · C++ · Python · Java
        </div>
      </aside>

      <section className="rounded-lg border border-border bg-surface p-6 sm:p-8 lg:col-span-7">
        {children}
      </section>
    </div>
  );
}
