import { NextResponse } from "next/server";
import { getApiUser, isSupabaseConfigured } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { profileUpdateSchema } from "@/lib/validation";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Authentication service is not configured yet." },
      { status: 503 },
    );
  }

  const user = await getApiUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const supabase = await createClient();
  const { data: profile, error } = await supabase
    .from("profiles")
    .select(
      "id,full_name,student_number,email,program,academic_year,division,role,created_at",
    )
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    return NextResponse.json({ error: "Profile not found." }, { status: 404 });
  }

  return NextResponse.json({ profile }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Authentication service is not configured yet." },
      { status: 503 },
    );
  }

  const user = await getApiUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid profile details." },
      { status: 400 },
    );
  }

  // Only allow editing non-privileged display fields; role/student_number/email stay locked.
  const adminDb = createAdminClient();
  const { data: profile, error } = await adminDb
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      division: parsed.data.division,
    })
    .eq("id", user.id)
    .select(
      "id,full_name,student_number,email,program,academic_year,division,role,created_at",
    )
    .single();

  if (error || !profile) {
    return NextResponse.json(
      { error: "Could not update profile." },
      { status: 400 },
    );
  }

  return NextResponse.json({ profile });
}
