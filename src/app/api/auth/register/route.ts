import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/auth";
import { checkSlidingWindowLimit, extractClientIp } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { registerSchema } from "@/lib/validation";

const GENERIC_CONFLICT_MESSAGE =
  "Unable to complete registration with these details. If you already registered, please sign in or contact the event coordinator.";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Authentication service is not configured yet." },
      { status: 503 },
    );
  }

  const ip = extractClientIp(request);
  const rate = await checkSlidingWindowLimit(`rate:register:${ip}`, 10, 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts from this network. Wait a minute and try again." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] || "form");
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return NextResponse.json(
      {
        error: "Please correct the highlighted registration fields.",
        fieldErrors,
      },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const adminDb = createAdminClient();

  // Check duplicate student_number or email server-side without revealing which exists or role.
  const [{ data: existingByNumber }, { data: existingByEmail }] =
    await Promise.all([
      adminDb
        .from("profiles")
        .select("id")
        .ilike("student_number", input.student_number)
        .limit(1)
        .maybeSingle(),
      adminDb
        .from("profiles")
        .select("id")
        .ilike("email", input.email)
        .limit(1)
        .maybeSingle(),
    ]);

  if (existingByNumber || existingByEmail) {
    return NextResponse.json(
      { error: GENERIC_CONFLICT_MESSAGE },
      { status: 409 },
    );
  }

  const url = new URL(request.url);
  const origin = process.env.NEXT_PUBLIC_APP_URL || url.origin;

  const supabase = await createClient();
  const { data, error: signUpError } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
      // Always force student role on server; passwords are never stored in metadata/profiles.
      data: {
        full_name: input.full_name,
        student_number: input.student_number,
        program: input.program,
        academic_year: input.academic_year,
        division: input.division,
        role: "student",
      },
    },
  });

  if (signUpError) {
    if (
      signUpError.message.toLowerCase().includes("already") ||
      signUpError.status === 422
    ) {
      return NextResponse.json(
        { error: GENERIC_CONFLICT_MESSAGE },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: "Unable to create account right now. Please try again." },
      { status: 400 },
    );
  }

  // Supabase returns an empty identities array when email already exists and confirmation is on.
  if (!data.user || (data.user.identities && data.user.identities.length === 0)) {
    return NextResponse.json(
      { error: GENERIC_CONFLICT_MESSAGE },
      { status: 409 },
    );
  }

  // Ensure profile row exists with server-enforced student role (idempotent with DB trigger).
  const { error: profileError } = await adminDb.from("profiles").upsert(
    {
      id: data.user.id,
      full_name: input.full_name,
      student_number: input.student_number,
      email: input.email,
      program: input.program,
      academic_year: input.academic_year,
      division: input.division,
      role: "student",
    },
    { onConflict: "id", ignoreDuplicates: true },
  );

  if (profileError) {
    return NextResponse.json(
      { error: GENERIC_CONFLICT_MESSAGE },
      { status: 409 },
    );
  }

  return NextResponse.json(
    {
      requiresEmailConfirmation: !data.session,
      redirectTo: "/dashboard",
    },
    { status: 201 },
  );
}
