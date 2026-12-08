import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/auth";
import { getRedisConnection } from "@/lib/queue";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const supabaseConfigured =
    isSupabaseConfigured() &&
    Boolean(
      process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY,
    );
  const redisConfigured = Boolean(process.env.REDIS_URL);
  const judge0Configured = Boolean(process.env.JUDGE0_BASE_URL);

  let redisStatus: "ok" | "unconfigured" | "unavailable" = redisConfigured
    ? "unavailable"
    : "unconfigured";

  if (redisConfigured) {
    try {
      const pong = await getRedisConnection().ping();
      if (pong === "PONG") redisStatus = "ok";
    } catch {
      redisStatus = "unavailable";
    }
  }

  const healthy = supabaseConfigured && redisStatus === "ok" && judge0Configured;

  return NextResponse.json(
    {
      status: healthy ? "ready" : "degraded",
      checks: {
        supabaseConfigured,
        redis: redisStatus,
        judge0Configured,
      },
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
