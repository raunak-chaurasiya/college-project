import { NextResponse } from "next/server";
import { isSupabaseConfigured, sanitizeRedirectPath } from "@/lib/auth";
import { checkSlidingWindowLimit, extractClientIp } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Authentication service is not configured yet." },
      { status: 503 },
    );
  }

  const ip = extractClientIp(request);
  const rate = await checkSlidingWindowLimit(`rate:login:${ip}`, 15, 60);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please wait a minute and try again." },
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

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid email address and password." },
      { status: 400 },
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return NextResponse.json(
      {
        error:
          "Invalid email or password, or your email confirmation is still pending.",
      },
      { status: 401 },
    );
  }

  const adminDb = createAdminClient();
  const { data: profile } = await adminDb
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  const requestedNext =
    typeof (body as { next?: unknown })?.next === "string"
      ? (body as { next: string }).next
      : null;

  const defaultDestination =
    profile?.role === "admin" ? "/admin" : "/dashboard";
  const redirectTo = requestedNext
    ? sanitizeRedirectPath(requestedNext)
    : defaultDestination;

  return NextResponse.json({
    redirectTo,
    role: profile?.role ?? "student",
  });
}
