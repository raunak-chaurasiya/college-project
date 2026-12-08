import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ProfileRole } from "@/types/database";

export function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

export function sanitizeRedirectPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/dashboard";
  }
  return next;
}

export async function getOptionalSessionProfile() {
  if (!isSupabaseConfigured()) {
    return { user: null, profile: null };
  }
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    return { user: null, profile: null };
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "id,full_name,student_number,email,program,academic_year,division,role,created_at",
    )
    .eq("id", user.id)
    .maybeSingle();
  return { user, profile };
}

export async function requireUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  return { supabase, user };
}

export async function requireRole(allowedRoles: ProfileRole[]) {
  const { supabase, user } = await requireUser();
  const adminDb = createAdminClient();
  const { data: profile } = await adminDb
    .from("profiles")
    .select(
      "id,full_name,student_number,email,program,academic_year,division,role,created_at",
    )
    .eq("id", user.id)
    .single();

  if (!profile || !allowedRoles.includes(profile.role)) {
    redirect("/dashboard");
  }
  return { supabase, user, profile, adminDb };
}

export async function requireAdminPage() {
  const { user, profile, adminDb } = await requireRole(["admin"]);
  return { user, profile, adminDb };
}

export async function getApiUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
}

export async function isAdmin(userId: string) {
  const db = createAdminClient();
  const { data } = await db
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();
  return data?.role === "admin";
}

export async function requireAdminApi() {
  const user = await getApiUser();
  if (!user) return { ok: false as const, status: 401, error: "Authentication required." };
  const adminDb = createAdminClient();
  const { data: profile } = await adminDb
    .from("profiles")
    .select("role,full_name")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") {
    return { ok: false as const, status: 403, error: "Administrator access required." };
  }
  return { ok: true as const, user, profile, adminDb };
}
