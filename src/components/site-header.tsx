"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Code2,
  Menu,
  ShieldCheck,
  User,
} from "lucide-react";
import { LogoutButton } from "@/components/ui-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const FUTURE_ROUTES = [
  {
    label: "Security & Deployment",
    phase: "Phase 9",
    description:
      "Final production checklist, responsive browser audit, and capacity verification.",
    icon: ShieldCheck,
  },
] as const;

type UpcomingNotice = {
  title: string;
  phase: string;
  description: string;
};

export function SiteHeader({
  signedIn = false,
  admin = false,
}: {
  signedIn?: boolean;
  admin?: boolean;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notice, setNotice] = useState<UpcomingNotice | null>(null);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex size-9 items-center justify-center rounded-md border border-border bg-surface-elevated text-accent">
              <Code2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <span className="flex items-baseline gap-2.5">
              <span className="font-display text-base font-medium tracking-tight text-foreground">
                CodeArena
              </span>
              <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
                ITronix 2026
              </span>
            </span>
          </Link>

          {signedIn ? (
            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-6 text-sm text-muted-foreground md:flex"
            >
              <Link
                href="/profile"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
              >
                <User className="size-4" strokeWidth={1.5} aria-hidden="true" />
                Profile
              </Link>
              <Link
                href="/dashboard"
                className="transition-colors hover:text-foreground"
              >
                Dashboard
              </Link>
              {admin && (
                <Link
                  href="/admin"
                  className="transition-colors hover:text-foreground"
                >
                  Admin
                </Link>
              )}
              <LogoutButton />
            </nav>
          ) : (
            <>
              <nav
                aria-label="Landing navigation"
                className="hidden items-center gap-6 text-sm text-muted-foreground md:flex"
              >
                <Link
                  href="/#tracks"
                  className="transition-colors hover:text-foreground"
                >
                  Tracks
                </Link>
                <Link
                  href="/#languages"
                  className="transition-colors hover:text-foreground"
                >
                  Languages
                </Link>
                <Link
                  href="/#format"
                  className="transition-colors hover:text-foreground"
                >
                  60-Min Format
                </Link>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                    >
                      <span>Portal</span>
                      <ChevronDown className="size-3.5" strokeWidth={1.5} />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-64">
                    <DropdownMenuLabel>Upcoming Modules</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {FUTURE_ROUTES.map((item) => {
                      const Icon = item.icon;
                      return (
                        <DropdownMenuItem
                          key={item.label}
                          onSelect={() =>
                            setNotice({
                              title: item.label,
                              phase: item.phase,
                              description: item.description,
                            })
                          }
                        >
                          <Icon
                            className="text-muted-foreground"
                            strokeWidth={1.5}
                          />
                          <span className="flex-1">{item.label}</span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {item.phase}
                          </span>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              </nav>

              <div className="hidden items-center gap-3 md:flex">
                <Link
                  href="/login"
                  className="rounded-sm px-2 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Log in
                </Link>
                <Button size="sm" asChild>
                  <Link href="/register">Register</Link>
                </Button>
              </div>
            </>
          )}

          <Button
            variant="outline"
            size="icon"
            className="md:hidden"
            aria-label="Open navigation menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="size-4" strokeWidth={1.5} />
          </Button>
        </div>
      </header>

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Code2 className="size-4 text-accent" strokeWidth={1.75} />
              <span>CodeArena</span>
              <Badge variant="outline" className="ml-1">
                ITronix 2026
              </Badge>
            </DialogTitle>
            <DialogDescription>
              College coding competition navigation
            </DialogDescription>
          </DialogHeader>

          {signedIn ? (
            <div className="flex flex-col gap-2 pt-2">
              <Button variant="outline" asChild className="justify-start">
                <Link href="/profile" onClick={() => setMobileOpen(false)}>
                  Profile
                </Link>
              </Button>
              <Button variant="outline" asChild className="justify-start">
                <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
                  Dashboard
                </Link>
              </Button>
              {admin && (
                <Button variant="outline" asChild className="justify-start">
                  <Link href="/admin" onClick={() => setMobileOpen(false)}>
                    Admin Panel
                  </Link>
                </Button>
              )}
              <div className="pt-2">
                <LogoutButton />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 pt-1">
              <div className="flex flex-col gap-1 border-b border-border pb-3">
                <Link
                  href="/#tracks"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-3 py-2 text-sm text-foreground hover:bg-surface-elevated"
                >
                  Competition Tracks
                </Link>
                <Link
                  href="/#languages"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-3 py-2 text-sm text-foreground hover:bg-surface-elevated"
                >
                  Supported Languages
                </Link>
                <Link
                  href="/#format"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-3 py-2 text-sm text-foreground hover:bg-surface-elevated"
                >
                  60-Minute Format
                </Link>
              </div>

              <div className="space-y-1.5">
                <p className="px-3 font-mono text-[11px] text-muted-foreground">
                  Upcoming Portal Modules
                </p>
                {FUTURE_ROUTES.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      setNotice({
                        title: item.label,
                        phase: item.phase,
                        description: item.description,
                      });
                    }}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm text-muted-foreground hover:bg-surface-elevated hover:text-foreground cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <span className="font-mono text-xs">{item.phase}</span>
                  </button>
                ))}
              </div>

              <DialogFooter className="flex-col gap-2 sm:flex-col">
                <Button asChild className="w-full">
                  <Link href="/register" onClick={() => setMobileOpen(false)}>
                    Register
                  </Link>
                </Button>
                <Button variant="outline" asChild className="w-full">
                  <Link href="/login" onClick={() => setMobileOpen(false)}>
                    Log in
                  </Link>
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(notice)} onOpenChange={() => setNotice(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="mb-2">
              <Badge variant="accent">{notice?.phase}</Badge>
            </div>
            <DialogTitle>{notice?.title}</DialogTitle>
            <DialogDescription>{notice?.description}</DialogDescription>
          </DialogHeader>
          <p className="rounded-md border border-border bg-background px-3 py-2 font-mono text-xs text-muted-foreground">
            Scheduled module — not yet active in the current build phase.
          </p>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setNotice(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
