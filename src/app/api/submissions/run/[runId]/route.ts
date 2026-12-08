import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getRedisConnection } from "@/lib/queue";
import { sampleRunRedisKey } from "@/app/api/submissions/run/route";
import { isValidUuid } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ runId: string }> },
) {
  const { runId } = await context.params;
  if (!isValidUuid(runId)) {
    return NextResponse.json({ error: "Invalid run ID." }, { status: 400 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  try {
    const redis = getRedisConnection();
    const raw = await redis.get(sampleRunRedisKey(runId));
    if (!raw) {
      return NextResponse.json(
        { error: "Sample run expired or not found." },
        { status: 404 },
      );
    }

    const parsed = JSON.parse(raw) as {
      userId: string;
      status: string;
      errorSummary?: string | null;
      results?: unknown[];
    };

    if (parsed.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    return NextResponse.json(
      {
        status: parsed.status,
        errorSummary: parsed.errorSummary ?? null,
        results: parsed.results ?? [],
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Execution status store is unavailable." },
      { status: 503 },
    );
  }
}
