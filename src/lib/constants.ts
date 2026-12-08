export const PROGRAMS = [
  "B.Com",
  "BCA",
  "BSc Computer Science",
  "BSc IT",
] as const;
export type SupportedProgram = (typeof PROGRAMS)[number];

export const STUDY_YEARS = ["FY", "SY", "TY"] as const;
export type AcademicYear = (typeof STUDY_YEARS)[number];

export const DIVISIONS = ["A", "B", "C", "D", "Other"] as const;

export const LANGUAGES = ["C", "C++", "Python", "Java"] as const;
export type SupportedLanguage = (typeof LANGUAGES)[number];

export const LANGUAGE_EDITOR_IDS: Record<SupportedLanguage, string> = {
  C: "c",
  "C++": "cpp",
  Python: "python",
  Java: "java",
};

export const DEFAULT_CONTEST_DURATION_MINUTES = 60;
export const DEFAULT_EXECUTION_TIME_LIMIT_MS = 2000;
export const DEFAULT_MEMORY_LIMIT_KB = 256_000;
export const MAX_SOURCE_LENGTH = 50_000;
