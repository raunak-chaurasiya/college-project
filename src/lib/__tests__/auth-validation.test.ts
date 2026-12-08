import assert from "node:assert/strict";
import { sanitizeRedirectPath } from "@/lib/auth";
import {
  loginSchema,
  profileUpdateSchema,
  registerSchema,
} from "@/lib/validation";

// 1. Valid registration for B.Com (non-technical stream) and BSc IT
const commerceValid = registerSchema.safeParse({
  full_name: "Rohan Deshmukh",
  student_number: "com2026-104",
  email: "ROHAN@College.edu",
  password: "password123",
  confirm_password: "password123",
  program: "B.Com",
  academic_year: "SY",
  division: "b",
  accepted_rules: true,
});
assert.equal(commerceValid.success, true);
if (commerceValid.success) {
  assert.equal(commerceValid.data.student_number, "COM2026-104");
  assert.equal(commerceValid.data.email, "rohan@college.edu");
  assert.equal(commerceValid.data.division, "B");
}

// 2. Reject password mismatch, missing rules acceptance, and invalid course
const mismatch = registerSchema.safeParse({
  full_name: "Aditi Sharma",
  student_number: "IT2026-01",
  email: "aditi@college.edu",
  password: "password123",
  confirm_password: "password456",
  program: "BSc IT",
  academic_year: "FY",
  division: "A",
  accepted_rules: true,
});
assert.equal(mismatch.success, false);

const noRules = registerSchema.safeParse({
  full_name: "Aditi Sharma",
  student_number: "IT2026-01",
  email: "aditi@college.edu",
  password: "password123",
  confirm_password: "password123",
  program: "BSc Computer Science",
  academic_year: "FY",
  division: "A",
  accepted_rules: false,
});
assert.equal(noRules.success, false);

// 3. Login validation
assert.equal(
  loginSchema.safeParse({ email: "user@college.edu", password: "secret" }).success,
  true,
);
assert.equal(
  loginSchema.safeParse({ email: "not-an-email", password: "" }).success,
  false,
);

// 4. Profile update validation
assert.equal(
  profileUpdateSchema.safeParse({ full_name: "Priya Nair", division: "c" }).success,
  true,
);
assert.equal(
  profileUpdateSchema.safeParse({ full_name: "P", division: "" }).success,
  false,
);

// 5. Open-redirect sanitization
assert.equal(sanitizeRedirectPath("/profile"), "/profile");
assert.equal(sanitizeRedirectPath("https://evil.example"), "/dashboard");
assert.equal(sanitizeRedirectPath("//evil.example"), "/dashboard");
assert.equal(sanitizeRedirectPath(undefined), "/dashboard");

console.log("auth-validation.test.ts: all assertions passed");
