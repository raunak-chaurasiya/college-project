import type { SupportedLanguage } from "@/lib/constants";

export const LANGUAGE_TEMPLATES: Record<SupportedLanguage, string> = {
  C: `#include <stdio.h>

int main(void) {
    // Read from stdin and print to stdout
    return 0;
}
`,
  "C++": `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Read from cin and write to cout
    return 0;
}
`,
  Python: `import sys


def solve() -> None:
    data = sys.stdin.read().split()
    # Write your solution here
    _ = data


if __name__ == "__main__":
    solve()
`,
  Java: `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws Exception {
        Scanner sc = new Scanner(System.in);
        // Write your solution here
    }
}
`,
};

export function getDraftStorageKey(
  userId: string,
  contestId: string,
  questionId: string,
  language: SupportedLanguage,
): string {
  return `codearena:draft:v1:${userId}:${contestId}:${questionId}:${language}`;
}
