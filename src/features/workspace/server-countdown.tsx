"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

export function formatRemainingClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function ServerCountdown({
  contestId,
  expiresAt,
  serverNowIso,
  onServerExpired,
  compact = false,
}: {
  contestId: string;
  expiresAt: string;
  serverNowIso: string;
  onServerExpired?: () => void;
  compact?: boolean;
}) {
  const offsetRef = useRef<number>(0);
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, new Date(expiresAt).getTime() - new Date(serverNowIso).getTime()),
  );
  const [serverExpired, setServerExpired] = useState(
    () => new Date(expiresAt).getTime() <= new Date(serverNowIso).getTime(),
  );
  const verifiedZeroRef = useRef(false);

  const syncWithServer = useCallback(async () => {
    try {
      const response = await fetch(`/api/contests/${contestId}/status`, {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = (await response.json()) as {
        serverNowIso: string;
        expiresAt: string | null;
        remainingMs: number;
        expired: boolean;
      };
      offsetRef.current = new Date(data.serverNowIso).getTime() - Date.now();
      setRemainingMs(data.remainingMs);
      if (data.expired) {
        setServerExpired(true);
        onServerExpired?.();
      }
    } catch {
      // Keep running with existing server-offset until connectivity recovers.
    }
  }, [contestId, onServerExpired]);

  useEffect(() => {
    offsetRef.current = new Date(serverNowIso).getTime() - Date.now();
    const initialRemaining = Math.max(
      0,
      new Date(expiresAt).getTime() - (Date.now() + offsetRef.current),
    );
    setRemainingMs(initialRemaining);
    verifiedZeroRef.current = false;

    const tick = window.setInterval(() => {
      const serverAlignedNow = Date.now() + offsetRef.current;
      const nextRemaining = Math.max(
        0,
        new Date(expiresAt).getTime() - serverAlignedNow,
      );
      setRemainingMs(nextRemaining);

      if (nextRemaining <= 0 && !verifiedZeroRef.current) {
        verifiedZeroRef.current = true;
        void syncWithServer();
      }
    }, 1000);

    const resync = window.setInterval(() => {
      void syncWithServer();
    }, 30_000);

    return () => {
      window.clearInterval(tick);
      window.clearInterval(resync);
    };
  }, [expiresAt, serverNowIso, syncWithServer]);

  const isExpired = serverExpired || remainingMs <= 0;
  const isFiveMinWarning = !isExpired && remainingMs <= 5 * 60_000;

  return (
    <div
      role="timer"
      aria-live="polite"
      className={cn(
        "flex items-center gap-2.5 rounded-md border px-3 py-1.5 transition-colors",
        isExpired
          ? "border-error/40 bg-error/10 text-error"
          : isFiveMinWarning
            ? "border-warning/40 bg-warning/10 text-warning"
            : "border-border bg-surface text-foreground",
      )}
    >
      {isFiveMinWarning || isExpired ? (
        <AlertTriangle className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      ) : (
        <Clock className="size-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
      )}
      <div className="flex items-baseline gap-2">
        {!compact && (
          <span className="hidden font-mono text-[11px] uppercase tracking-wider text-current/80 sm:inline">
            {isExpired ? "Time Over" : isFiveMinWarning ? "< 5 min left" : "Time Left"}
          </span>
        )}
        <strong className="font-mono text-sm font-medium tabular-nums sm:text-base">
          {formatRemainingClock(remainingMs)}
        </strong>
      </div>
    </div>
  );
}
