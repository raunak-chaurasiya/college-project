"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

export function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleLogout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      if (
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      ) {
        const supabase = createClient();
        await supabase.auth.signOut();
      }
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={handleLogout}
      className="gap-1.5"
    >
      <LogOut className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
      <span>{busy ? "Signing out…" : "Log out"}</span>
    </Button>
  );
}
