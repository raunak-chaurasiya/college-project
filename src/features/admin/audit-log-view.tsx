"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { AdminAuditEntry } from "@/features/admin/admin-types";

export function AuditLogView({ logs }: { logs: AdminAuditEntry[] }) {
  return (
    <Card>
      <CardHeader className="border-b border-border pb-4">
        <CardTitle className="text-base">
          Faculty Audit Log ({logs.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-5">
        {logs.length === 0 ? (
          <EmptyState
            title="No audit events recorded yet"
            description="Contest creation, schedule edits, registration toggles, and question bank changes are logged automatically."
          />
        ) : (
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface-elevated/60 font-mono text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Administrator</th>
                  <th className="px-4 py-3 font-medium">Details</th>
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{entry.action}</Badge>
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {entry.profiles?.full_name || "Administrator"}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                      {JSON.stringify(entry.details)}
                    </td>
                    <td className="px-4 py-3 font-mono text-muted-foreground">
                      {new Date(entry.created_at).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata",
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
