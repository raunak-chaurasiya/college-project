import { Code2 } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="space-y-3 md:col-span-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-7 items-center justify-center rounded-md border border-border bg-surface-elevated text-accent">
                <Code2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <span className="font-display text-sm font-medium text-foreground">
                CodeArena
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                · ITronix 2026
              </span>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
              College-level timed programming competition for FYBSc CS, FYBSc IT,
              FYBCA, SYBCA, TYBCA, and Commerce students.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-6 text-sm sm:grid-cols-3 md:col-span-7">
            <div className="space-y-2.5">
              <p className="font-medium text-foreground">Competition</p>
              <ul className="space-y-2 text-muted-foreground">
                <li>
                  <a href="#tracks" className="transition-colors hover:text-foreground">
                    Beginner &amp; Advanced
                  </a>
                </li>
                <li>
                  <a href="#languages" className="transition-colors hover:text-foreground">
                    Supported Languages
                  </a>
                </li>
                <li>
                  <a href="#format" className="transition-colors hover:text-foreground">
                    60-Minute Format
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-medium text-foreground">Upcoming Routes</p>
              <ul className="space-y-2 text-muted-foreground">
                <li>
                  <span className="inline-flex items-center gap-1.5">
                    <span>Student Registration</span>
                    <span className="font-mono text-[11px] text-muted-foreground/70">
                      Phase 3
                    </span>
                  </span>
                </li>
                <li>
                  <span className="inline-flex items-center gap-1.5">
                    <span>Contest Workspace</span>
                    <span className="font-mono text-[11px] text-muted-foreground/70">
                      Phase 6
                    </span>
                  </span>
                </li>
                <li>
                  <span className="inline-flex items-center gap-1.5">
                    <span>Track Leaderboard</span>
                    <span className="font-mono text-[11px] text-muted-foreground/70">
                      Phase 9
                    </span>
                  </span>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-medium text-foreground">Execution</p>
              <ul className="space-y-2 font-mono text-xs text-muted-foreground">
                <li>C · GCC</li>
                <li>C++ · G++</li>
                <li>Python 3</li>
                <li>Java · OpenJDK</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <p>CodeArena · ITronix 2026 College Coding Challenge</p>
          <p className="font-mono">
            Server-timed · Isolated sandbox evaluation · Separate track rankings
          </p>
        </div>
      </div>
    </footer>
  );
}
