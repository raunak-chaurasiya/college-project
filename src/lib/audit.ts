import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export async function recordAdminAudit(
  adminDb: SupabaseClient<Database>,
  entry: {
    adminId: string;
    action: string;
    entityType: "contest" | "track" | "question";
    entityId?: string | null;
    details?: Record<string, unknown>;
  },
) {
  await adminDb.from("admin_audit_logs").insert({
    admin_id: entry.adminId,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId ?? null,
    details: entry.details ?? {},
  });
}
