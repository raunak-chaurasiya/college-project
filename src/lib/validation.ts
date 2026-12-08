import { z } from "zod";
import {
  DEFAULT_EXECUTION_TIME_LIMIT_MS,
  DEFAULT_MEMORY_LIMIT_KB,
  LANGUAGES,
  MAX_SOURCE_LENGTH,
  PROGRAMS,
  STUDY_YEARS,
} from "@/lib/constants";

export function isValidUuid(value: string | null | undefined): boolean {
  return Boolean(value && z.string().uuid().safeParse(value).success);
}

export const registerSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(2, "Enter your full name (at least 2 characters).")
      .max(100, "Full name must be 100 characters or fewer."),
    student_number: z
      .string()
      .trim()
      .min(2, "Enter your college roll number or PRN.")
      .max(40, "Roll number / PRN must be 40 characters or fewer.")
      .regex(
        /^[A-Za-z0-9/_-]+$/,
        "Roll number / PRN may only contain letters, numbers, hyphens, underscores, or slashes.",
      )
      .transform((val) => val.toUpperCase()),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("Enter a valid email address.")
      .max(160, "Email address is too long."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(128, "Password must be 128 characters or fewer."),
    confirm_password: z.string().min(1, "Please confirm your password."),
    program: z.enum(PROGRAMS, {
      error: "Select your course.",
    }),
    academic_year: z.enum(STUDY_YEARS, {
      error: "Select your academic year.",
    }),
    division: z
      .string()
      .trim()
      .min(1, "Select or enter your division.")
      .max(20, "Division must be 20 characters or fewer.")
      .regex(
        /^[A-Za-z0-9 -]+$/,
        "Division may only contain letters, numbers, spaces, or hyphens.",
      )
      .transform((val) => val.toUpperCase()),
    accepted_rules: z.literal(true, {
      error: "You must accept the competition rules to register.",
    }),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match.",
    path: ["confirm_password"],
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const profileUpdateSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(100, "Full name must be 100 characters or fewer."),
  division: z
    .string()
    .trim()
    .min(1, "Division cannot be empty.")
    .max(20, "Division must be 20 characters or fewer.")
    .regex(
      /^[A-Za-z0-9 -]+$/,
      "Division may only contain letters, numbers, spaces, or hyphens.",
    )
    .transform((val) => val.toUpperCase()),
});

export const joinSchema = z.object({
  trackName: z.enum(["beginner", "advanced"]),
});

export const submissionSchema = z.object({
  contestId: z.string().uuid(),
  questionId: z.string().uuid(),
  language: z.enum(LANGUAGES),
  sourceCode: z.string().min(1).max(MAX_SOURCE_LENGTH),
});

const contestBaseSchema = z.object({
  title: z.string().trim().min(3, "Contest title must be at least 3 characters.").max(120),
  slug: z
    .string()
    .trim()
    .min(3, "Slug must be at least 3 characters.")
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug may only contain lowercase letters, numbers, and hyphens."),
  description: z.string().trim().max(2000).optional().default(""),
  duration_minutes: z.number().int().min(15).max(180).default(60),
  status: z.enum(["draft", "scheduled", "live", "ended"]).default("live"),
  registration_open: z.boolean().default(true),
  is_common_final_round: z.boolean().default(false),
  start_at: z.string().datetime().nullable().optional(),
  end_at: z.string().datetime().nullable().optional(),
  enabled_tracks: z
    .array(z.enum(["beginner", "advanced"]))
    .min(1, "Select at least one track.")
    .default(["beginner", "advanced"]),
});

export const contestSchema = contestBaseSchema.refine(
  (data) =>
    !data.start_at ||
    !data.end_at ||
    new Date(data.end_at).getTime() > new Date(data.start_at).getTime(),
  {
    message: "End time must be after start time.",
    path: ["end_at"],
  },
);

export const contestUpdateSchema = contestBaseSchema
  .extend({
    contest_id: z.string().uuid(),
  })
  .refine(
    (data) =>
      !data.start_at ||
      !data.end_at ||
      new Date(data.end_at).getTime() > new Date(data.start_at).getTime(),
    {
      message: "End time must be after start time.",
      path: ["end_at"],
    },
  );

const testCaseSchema = z.object({
  input_data: z.string(),
  expected_output: z.string().min(1, "Expected output cannot be empty."),
  is_sample: z.boolean().default(false),
  points: z.number().int().min(0).max(100).default(1),
});

const questionBaseSchema = z.object({
  contest_id: z.string().uuid(),
  track_name: z.enum(["beginner", "advanced"]),
  title: z.string().trim().min(3, "Question title must be at least 3 characters.").max(160),
  statement: z.string().trim().min(10, "Problem description must be at least 10 characters.").max(12000),
  difficulty: z.enum(["easy", "medium", "hard"]),
  marks: z.number().int().min(1).max(500),
  execution_time_limit: z
    .number()
    .int()
    .min(500)
    .max(15000)
    .default(DEFAULT_EXECUTION_TIME_LIMIT_MS),
  memory_limit: z
    .number()
    .int()
    .min(16384)
    .max(524288)
    .default(DEFAULT_MEMORY_LIMIT_KB),
  input_format: z.string().trim().max(3000).optional().default(""),
  output_format: z.string().trim().max(3000).optional().default(""),
  constraints: z.string().trim().max(3000).optional().default(""),
  test_cases: z.array(testCaseSchema).min(2, "Provide at least 1 sample and 1 hidden test case.").max(50),
});

export const questionSchema = questionBaseSchema
  .refine((data) => data.test_cases.some((tc) => tc.is_sample), {
    message: "At least one sample test case is required.",
    path: ["test_cases"],
  })
  .refine((data) => data.test_cases.some((tc) => !tc.is_sample && tc.points > 0), {
    message: "At least one hidden test case with positive points is required.",
    path: ["test_cases"],
  });

export const questionUpdateSchema = questionBaseSchema
  .extend({
    question_id: z.string().uuid(),
  })
  .refine((data) => data.test_cases.some((tc) => tc.is_sample), {
    message: "At least one sample test case is required.",
    path: ["test_cases"],
  })
  .refine((data) => data.test_cases.some((tc) => !tc.is_sample && tc.points > 0), {
    message: "At least one hidden test case with positive points is required.",
    path: ["test_cases"],
  });
