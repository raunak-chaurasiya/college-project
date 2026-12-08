import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { adminDb } = auth;

  const { data, error } = await adminDb
    .from("admin_audit_logs")
    .select(
      "id,action,entity_type,entity_id,details,created_at,profiles(full_name,email)",
    )
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(
    { logs: data || [] },
    { headers: { "Cache-Control": "no-store" } },
  );
}
