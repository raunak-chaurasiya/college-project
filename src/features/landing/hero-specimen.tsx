"use client";

import { useState } from "react";
import { CheckCircle2, Clock, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type LanguageKey = "Python" | "C++" | "C" | "Java";

const SPECIMENS: Record<
  LanguageKey,
  { runtime: string; filename: string; code: string }
> = {
  Python: {
    runtime: "Python 3",
    filename: "solution.py",
    code: `import sys

a, b = map(int, sys.stdin.read().split())
print(a + b)`,
  },
  "C++": {
    runtime: "G++ (C++17)",
    filename: "main.cpp",
    code: `#include <iostream>
using namespace std;

int main() {
    long long a, b;
    if (cin >> a >> b) cout << a + b << "\\n";
    return 0;
}`,
  },
  C: {
    runtime: "GCC (C11)",
    filename: "main.c",
    code: `#include <stdio.h>

int main(void) {
    long long a, b;
    if (scanf("%lld %lld", &a, &b) == 2)
        printf("%lld\\n", a + b);
    return 0;
}`,
  },
  Java: {
    runtime: "OpenJDK",
    filename: "Main.java",
    code: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.println(sc.nextLong() + sc.nextLong());
    }
}`,
  },
};

const LANGUAGES: LanguageKey[] = ["Python", "C++", "C", "Java"];

export function HeroSpecimen() {
  const [language, setLanguage] = useState<LanguageKey>("Python");
  const specimen = SPECIMENS[language];

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-border bg-surface-elevated px-4 py-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Terminal className="size-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
          <span className="font-mono text-foreground">{specimen.filename}</span>
          <span className="hidden font-mono text-muted-foreground sm:inline">
            · {specimen.runtime}
          </span>
        </div>
        <Badge variant="outline" className="tabular-nums text-foreground">
          <Clock className="size-3 text-accent" strokeWidth={1.75} aria-hidden="true" />
          <span>60:00</span>
        </Badge>
      </div>

      <div
        role="tablist"
        aria-label="Preview programming language"
        className="flex border-b border-border bg-background/60 px-2 pt-2"
      >
        {LANGUAGES.map((item) => {
          const active = item === language;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setLanguage(item)}
              className={cn(
                "border-b-2 px-3 py-2 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                active
                  ? "border-accent text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {item}
            </button>
          );
        })}
      </div>

      <div className="bg-background p-4">
        <pre className="overflow-x-auto font-mono text-xs leading-6 text-foreground/95">
          <code>{specimen.code}</code>
        </pre>
      </div>

      <div className="grid grid-cols-2 divide-x divide-border border-t border-border bg-surface text-xs">
        <div className="p-3.5">
          <p className="font-mono text-[11px] text-muted-foreground">stdin</p>
          <p className="mt-1 font-mono text-foreground">14 28</p>
        </div>
        <div className="p-3.5">
          <p className="font-mono text-[11px] text-muted-foreground">stdout</p>
          <p className="mt-1 font-mono text-foreground">42</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border bg-surface-elevated/60 px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-1.5 font-mono text-success">
          <CheckCircle2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          Sample check passed
        </span>
        <span className="font-mono text-muted-foreground">
          Isolated sandbox · No network
        </span>
      </div>
    </div>
  );
}
