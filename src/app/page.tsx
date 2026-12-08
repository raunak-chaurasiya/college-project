import {
  Clock,
  Cpu,
  Layers,
  ShieldCheck,
  TerminalSquare,
} from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HeroSpecimen } from "@/features/landing/hero-specimen";
import { RegistrationCtaButtons } from "@/features/landing/registration-cta";

const TRACKS = [
  {
    index: "01",
    name: "Beginner Track",
    subtitle: "Logic & Fundamental Programming",
    audience:
      "Recommended for first-time competitors, Commerce students, and first-year cohorts building coding confidence.",
    focus: [
      "Standard input/output parsing and arithmetic logic",
      "Conditionals, loops, and basic string/array traversal",
      "Python is recommended to start; C, C++, and Java remain available",
    ],
    ranking: "Ranked independently within the Beginner leaderboard",
  },
  {
    index: "02",
    name: "Advanced Track",
    subtitle: "Algorithmic Problem Solving",
    audience:
      "Designed for students comfortable with data structures, time complexity constraints, and multi-case edge handling.",
    focus: [
      "Arrays, hashing, sorting, and prefix/subarray techniques",
      "Strings, recursion, and optimization under strict runtime bounds",
      "Weighted hidden test cases with partial scoring support",
    ],
    ranking: "Ranked independently within the Advanced leaderboard",
  },
] as const;

const LANGUAGES = [
  {
    name: "C",
    standard: "GCC · C11",
    summary:
      "Direct memory control and deterministic standard I/O via stdio.h.",
    ioNote: "scanf / printf",
  },
  {
    name: "C++",
    standard: "G++ · C++17",
    summary:
      "STL containers and fast execution for time-sensitive algorithmic tasks.",
    ioNote: "cin / cout",
  },
  {
    name: "Python",
    standard: "Python 3",
    summary:
      "Concise syntax suited for rapid logic expression across both tracks.",
    ioNote: "sys.stdin / print",
  },
  {
    name: "Java",
    standard: "OpenJDK",
    summary:
      "Strongly typed object-oriented standard library with Scanner or BufferedReader.",
    ioNote: "public class Main",
  },
] as const;

const ELIGIBLE_COHORTS = [
  "FYBSc Computer Science",
  "FYBSc Information Technology",
  "FYBCA",
  "SYBCA",
  "TYBCA",
  "Commerce",
] as const;

const FORMAT_RULES = [
  {
    label: "Attempt Duration",
    value: "60 minutes per participant, enforced with server-side timestamps",
  },
  {
    label: "Track Selection",
    value: "Course does not restrict track choice; locked once you press Start",
  },
  {
    label: "Evaluation Sandbox",
    value: "Isolated execution off-server via Judge0 with network access disabled",
  },
  {
    label: "Scoring & Tie-Break",
    value: "Best score per question, ranked by total score, full solves, and solve time",
  },
] as const;

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-border">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8">
            <div className="space-y-6 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <Badge variant="accent">ITronix 2026</Badge>
                <span className="font-mono text-xs text-muted-foreground">
                  College Coding Competition
                </span>
              </div>

              <h1 className="font-display text-3xl font-medium leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem]">
                A disciplined coding arena for college problem solvers.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
                CodeArena hosts the ITronix 2026 programming challenge for
                students across B.Sc. Computer Science, B.Sc. IT, BCA, and
                Commerce. Pick your track, write solutions in the browser, and
                run against isolated test suites in a 60-minute window.
              </p>

              <RegistrationCtaButtons />

              <div className="grid grid-cols-3 gap-4 border-t border-border pt-6">
                <div>
                  <p className="font-mono text-lg font-medium tabular-nums text-foreground sm:text-xl">
                    60 min
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Server-timed attempt
                  </p>
                </div>
                <div>
                  <p className="font-mono text-lg font-medium tabular-nums text-foreground sm:text-xl">
                    2 tracks
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Beginner &amp; Advanced
                  </p>
                </div>
                <div>
                  <p className="font-mono text-lg font-medium tabular-nums text-foreground sm:text-xl">
                    4 langs
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    C, C++, Python, Java
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <HeroSpecimen />
            </div>
          </div>
        </section>

        {/* Two Tracks */}
        <section id="tracks" className="border-b border-border">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-mono text-xs text-accent">
                  <Layers className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Competition Tracks</span>
                </div>
                <h2 className="font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                  Two independent tracks, separate leaderboards
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                Students choose their track when entering a contest. Academic
                stream never restricts which track you select.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {TRACKS.map((track) => (
                <Card key={track.index} className="flex flex-col justify-between">
                  <CardHeader className="border-b border-border pb-5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-accent">
                        Track {track.index}
                      </span>
                      <Badge variant="outline">{track.subtitle}</Badge>
                    </div>
                    <CardTitle className="text-xl">{track.name}</CardTitle>
                    <p className="pt-1 text-sm leading-relaxed text-muted-foreground">
                      {track.audience}
                    </p>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col justify-between gap-6 pt-5">
                    <ul className="space-y-2.5 text-sm text-foreground/90">
                      {track.focus.map((item) => (
                        <li key={item} className="flex items-start gap-2.5">
                          <span
                            className="mt-2 size-1.5 shrink-0 rounded-full bg-accent"
                            aria-hidden="true"
                          />
                          <span className="leading-relaxed">{item}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="border-t border-border pt-4 font-mono text-xs text-muted-foreground">
                      {track.ranking}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Four Programming Languages */}
        <section id="languages" className="border-b border-border">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-mono text-xs text-accent">
                  <TerminalSquare className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  <span>Supported Toolchain</span>
                </div>
                <h2 className="font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                  Four languages, one isolated judge
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
                Every submission runs in an isolated sandbox with CPU, wall-time,
                and memory limits enforced outside the web application.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
              {LANGUAGES.map((lang) => (
                <div
                  key={lang.name}
                  className="flex flex-col justify-between gap-5 bg-surface p-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-xl font-medium text-foreground">
                        {lang.name}
                      </h3>
                      <span className="font-mono text-xs text-muted-foreground">
                        {lang.standard}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {lang.summary}
                    </p>
                  </div>
                  <div className="border-t border-border pt-3 font-mono text-xs text-foreground/80">
                    {lang.ioNote}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Competition Format (60 Minutes) */}
        <section id="format" className="border-b border-border">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="flex flex-col justify-between rounded-lg border border-border bg-surface p-6 sm:p-8 lg:col-span-5">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 font-mono text-xs text-accent">
                    <Clock className="size-4" strokeWidth={1.5} aria-hidden="true" />
                    <span>Timed Examination</span>
                  </div>
                  <p className="font-mono text-5xl font-medium tracking-tight tabular-nums text-foreground sm:text-6xl">
                    60:00
                  </p>
                  <h2 className="font-display text-xl font-medium text-foreground">
                    Sixty minutes from the moment you start
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Your personal countdown starts only when you press Start
                    inside the contest lobby. All submission deadlines are
                    verified against server timestamps.
                  </p>
                </div>

                <div className="mt-8 border-t border-border pt-5">
                  <p className="mb-2.5 font-mono text-xs text-muted-foreground">
                    Eligible cohorts
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ELIGIBLE_COHORTS.map((cohort) => (
                      <Badge key={cohort} variant="outline">
                        {cohort}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-surface lg:col-span-7">
                <div className="flex items-center justify-between border-b border-border px-6 py-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <Cpu className="size-4 text-accent" strokeWidth={1.5} aria-hidden="true" />
                    <span>Competition Specification</span>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    ITronix 2026 Rules
                  </span>
                </div>

                <dl className="divide-y divide-border">
                  {FORMAT_RULES.map((rule) => (
                    <div
                      key={rule.label}
                      className="grid grid-cols-1 gap-1.5 px-6 py-4 sm:grid-cols-12 sm:gap-4"
                    >
                      <dt className="text-sm font-medium text-foreground sm:col-span-4">
                        {rule.label}
                      </dt>
                      <dd className="text-sm leading-relaxed text-muted-foreground sm:col-span-8">
                        {rule.value}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="flex items-start gap-3 border-t border-border bg-surface-elevated/40 px-6 py-4 text-xs leading-relaxed text-muted-foreground">
                  <ShieldCheck
                    className="mt-0.5 size-4 shrink-0 text-success"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                  <span>
                    Hidden test cases remain strictly on the evaluation server
                    and are never exposed to the browser. Faculty confirm final
                    rankings after contest closure.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Registration CTA */}
        <section id="register">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
            <div className="flex flex-col justify-between gap-8 rounded-lg border border-border bg-surface p-6 sm:p-10 lg:flex-row lg:items-center">
              <div className="max-w-xl space-y-2.5">
                <Badge variant="accent">ITronix 2026 · Open Registration</Badge>
                <h2 className="font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
                  Ready to enter CodeArena?
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Create your student account with your college roll number or
                  PRN, select your track when the contest opens, and compete in
                  a 60-minute timed session.
                </p>
              </div>
              <RegistrationCtaButtons
                primaryLabel="Register for ITronix 2026"
                secondaryLabel="Review 60-min rules"
                secondaryHref="#format"
              />
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
