import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isValidUuid } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ submissionId: string }> },
) {
  const { submissionId } = await context.params;
  if (!isValidUuid(submissionId)) {
    return NextResponse.json({ error: "Invalid submission ID." }, { status: 400 });
  }
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const db = createAdminClient();
  const { data, error } = await db
    .from("submissions")
    .select(
      "id,language,status,score,max_score,passed_test_cases,total_test_cases,execution_time,memory_used,error_summary,created_at,evaluated_at,contest_participants!inner(student_id)",
    )
    .eq("id", submissionId)
    .eq("contest_participants.student_id", user.id)
    .single();

  if (error || !data) {
    return NextResponse.json(
      { error: "Submission not found." },
      { status: 404 },
    );
  }

  return NextResponse.json(
    {
      id: data.id,
      language: data.language,
      status: data.status,
      score: data.score,
      max_score: data.max_score,
      passed_tests: data.passed_test_cases,
      total_tests: data.total_test_cases,
      execution_time: data.execution_time,
      memory_used: data.memory_used,
      error_summary: data.error_summary,
      created_at: data.created_at,
      evaluated_at: data.evaluated_at,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
