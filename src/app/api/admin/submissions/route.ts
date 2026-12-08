import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { isValidUuid } from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { adminDb } = auth;

  const url = new URL(request.url);
  const contestId = url.searchParams.get("contestId");
  if (!contestId || !isValidUuid(contestId)) {
    return NextResponse.json(
      { error: "Valid contestId is required." },
      { status: 400 },
    );
  }

  const { data: participants } = await adminDb
    .from("contest_participants")
    .select(
      "id,tracks(name,title),profiles(full_name,student_number,program,academic_year)",
    )
    .eq("contest_id", contestId);

  const participantIds = (participants || []).map((p) => p.id);
  if (participantIds.length === 0) {
    return NextResponse.json({ submissions: [] });
  }

  const [{ data: submissions, error }, { data: tracks }] = await Promise.all([
    adminDb
      .from("submissions")
      .select(
        "id,participant_id,question_id,language,status,score,max_score,passed_test_cases,total_test_cases,execution_time,memory_used,created_at,evaluated_at",
      )
      .in("participant_id", participantIds)
      .order("created_at", { ascending: false })
      .limit(100),
    adminDb.from("tracks").select("id").eq("contest_id", contestId),
  ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const trackIds = (tracks || []).map((t) => t.id);
  const { data: questions } = trackIds.length
    ? await adminDb
        .from("questions")
        .select("id,title")
        .in("track_id", trackIds)
    : { data: [] };

  const pMap = new Map((participants || []).map((p) => [p.id, p]));
  const qMap = new Map((questions || []).map((q) => [q.id, q.title]));

  const rows = (submissions || []).map((s) => {
    const p = pMap.get(s.participant_id);
    return {
      id: s.id,
      student_name: p?.profiles?.full_name || "Student",
      student_number: p?.profiles?.student_number || "",
      program: p?.profiles?.program || "",
      academic_year: p?.profiles?.academic_year || "",
      track_name: p?.tracks?.name || "",
      track_title: p?.tracks?.title || "",
      question_title: qMap.get(s.question_id) || "Question",
      language: s.language,
      status: s.status,
      score: s.score,
      max_score: s.max_score,
      passed_test_cases: s.passed_test_cases,
      total_test_cases: s.total_test_cases,
      execution_time: s.execution_time,
      memory_used: s.memory_used,
      created_at: s.created_at,
    };
  });

  return NextResponse.json(
    { submissions: rows },
    { headers: { "Cache-Control": "no-store" } },
  );
}
