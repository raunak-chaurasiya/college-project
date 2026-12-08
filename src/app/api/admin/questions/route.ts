import { NextResponse } from "next/server";
import { recordAdminAudit } from "@/lib/audit";
import { requireAdminApi } from "@/lib/auth";
import { isValidUuid, questionSchema, questionUpdateSchema } from "@/lib/validation";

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

  const { data: tracks, error: trackError } = await adminDb
    .from("tracks")
    .select("id,name,title")
    .eq("contest_id", contestId);

  if (trackError) {
    return NextResponse.json({ error: trackError.message }, { status: 500 });
  }

  const trackIds = (tracks || []).map((t) => t.id);
  if (trackIds.length === 0) {
    return NextResponse.json({ questions: [] });
  }

  const { data: questions, error: qError } = await adminDb
    .from("questions")
    .select(
      "id,track_id,title,statement,difficulty,marks,execution_time_limit,memory_limit,input_format,output_format,constraints,display_order,created_at",
    )
    .in("track_id", trackIds)
    .order("display_order");

  if (qError) {
    return NextResponse.json({ error: qError.message }, { status: 500 });
  }

  const questionIds = (questions || []).map((q) => q.id);
  const { data: testCases } = questionIds.length
    ? await adminDb
        .from("test_cases")
        .select(
          "id,question_id,input_data,expected_output,is_sample,points,display_order",
        )
        .in("question_id", questionIds)
        .order("display_order")
    : { data: [] };

  const trackMap = new Map((tracks || []).map((t) => [t.id, t]));
  const result = (questions || []).map((q) => {
    const track = trackMap.get(q.track_id);
    const qCases = (testCases || []).filter((tc) => tc.question_id === q.id);
    return {
      ...q,
      track_name: track?.name || "beginner",
      track_title: track?.title || "Track",
      test_cases: qCases,
    };
  });

  return NextResponse.json(
    { questions: result },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user, adminDb } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = questionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid question fields." },
      { status: 400 },
    );
  }

  const input = parsed.data;
  const { data: track } = await adminDb
    .from("tracks")
    .select("id")
    .eq("contest_id", input.contest_id)
    .eq("name", input.track_name)
    .maybeSingle();

  if (!track) {
    return NextResponse.json(
      { error: `Track "${input.track_name}" is not enabled on this contest.` },
      { status: 404 },
    );
  }

  const { data: lastQuestion } = await adminDb
    .from("questions")
    .select("display_order")
    .eq("track_id", track.id)
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextOrder = Number(lastQuestion?.display_order || 0) + 1;

  const { data: question, error: questionError } = await adminDb
    .from("questions")
    .insert({
      track_id: track.id,
      title: input.title,
      statement: input.statement,
      difficulty: input.difficulty,
      marks: input.marks,
      execution_time_limit: input.execution_time_limit,
      memory_limit: input.memory_limit,
      input_format: input.input_format,
      output_format: input.output_format,
      constraints: input.constraints,
      display_order: nextOrder,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (questionError || !question) {
    return NextResponse.json(
      { error: questionError?.message || "Could not create question." },
      { status: 400 },
    );
  }

  const cases = input.test_cases.map((item, index) => ({
    question_id: question.id,
    display_order: index + 1,
    input_data: item.input_data,
    expected_output: item.expected_output,
    is_sample: item.is_sample,
    points: item.is_sample ? 0 : item.points,
  }));

  const { error: caseError } = await adminDb.from("test_cases").insert(cases);
  if (caseError) {
    await adminDb.from("questions").delete().eq("id", question.id);
    return NextResponse.json({ error: caseError.message }, { status: 400 });
  }

  await recordAdminAudit(adminDb, {
    adminId: user.id,
    action: "question.create",
    entityType: "question",
    entityId: question.id,
    details: {
      contest_id: input.contest_id,
      track_name: input.track_name,
      title: input.title,
      marks: input.marks,
      sample_cases: cases.filter((c) => c.is_sample).length,
      hidden_cases: cases.filter((c) => !c.is_sample).length,
    },
  });

  return NextResponse.json(
    { success: true, questionId: question.id },
    { status: 201 },
  );
}

export async function PATCH(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user, adminDb } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = questionUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid question fields." },
      { status: 400 },
    );
  }

  const input = parsed.data;

  const [{ data: existingQuestion }, { data: targetTrack }] = await Promise.all([
    adminDb
      .from("questions")
      .select("id,track_id,display_order")
      .eq("id", input.question_id)
      .maybeSingle(),
    adminDb
      .from("tracks")
      .select("id")
      .eq("contest_id", input.contest_id)
      .eq("name", input.track_name)
      .maybeSingle(),
  ]);

  if (!existingQuestion) {
    return NextResponse.json({ error: "Question not found." }, { status: 404 });
  }
  if (!targetTrack) {
    return NextResponse.json(
      { error: `Track "${input.track_name}" is not enabled on this contest.` },
      { status: 404 },
    );
  }

  let displayOrder = existingQuestion.display_order;
  if (existingQuestion.track_id !== targetTrack.id) {
    const { data: lastInTarget } = await adminDb
      .from("questions")
      .select("display_order")
      .eq("track_id", targetTrack.id)
      .order("display_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    displayOrder = Number(lastInTarget?.display_order || 0) + 1;
  }

  const { error: updateError } = await adminDb
    .from("questions")
    .update({
      track_id: targetTrack.id,
      title: input.title,
      statement: input.statement,
      difficulty: input.difficulty,
      marks: input.marks,
      execution_time_limit: input.execution_time_limit,
      memory_limit: input.memory_limit,
      input_format: input.input_format,
      output_format: input.output_format,
      constraints: input.constraints,
      display_order: displayOrder,
    })
    .eq("id", input.question_id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }

  await adminDb
    .from("test_cases")
    .delete()
    .eq("question_id", input.question_id);

  const cases = input.test_cases.map((item, index) => ({
    question_id: input.question_id,
    display_order: index + 1,
    input_data: item.input_data,
    expected_output: item.expected_output,
    is_sample: item.is_sample,
    points: item.is_sample ? 0 : item.points,
  }));

  const { error: caseError } = await adminDb.from("test_cases").insert(cases);
  if (caseError) {
    return NextResponse.json({ error: caseError.message }, { status: 400 });
  }

  await recordAdminAudit(adminDb, {
    adminId: user.id,
    action: "question.update",
    entityType: "question",
    entityId: input.question_id,
    details: {
      contest_id: input.contest_id,
      track_name: input.track_name,
      title: input.title,
      marks: input.marks,
      sample_cases: cases.filter((c) => c.is_sample).length,
      hidden_cases: cases.filter((c) => !c.is_sample).length,
    },
  });

  return NextResponse.json({ success: true, questionId: input.question_id });
}

export async function DELETE(request: Request) {
  const auth = await requireAdminApi();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { user, adminDb } = auth;

  const url = new URL(request.url);
  const questionId = url.searchParams.get("questionId");
  if (!questionId || !isValidUuid(questionId)) {
    return NextResponse.json(
      { error: "Valid questionId is required." },
      { status: 400 },
    );
  }

  const { count: submissionCount } = await adminDb
    .from("submissions")
    .select("id", { count: "exact", head: true })
    .eq("question_id", questionId);

  if ((submissionCount || 0) > 0) {
    return NextResponse.json(
      {
        error:
          "Cannot delete a question that already has student submissions. Edit it instead.",
      },
      { status: 409 },
    );
  }

  const { data: deleted, error } = await adminDb
    .from("questions")
    .delete()
    .eq("id", questionId)
    .select("id,title")
    .maybeSingle();

  if (error || !deleted) {
    return NextResponse.json(
      { error: error?.message || "Question not found." },
      { status: 400 },
    );
  }

  await recordAdminAudit(adminDb, {
    adminId: user.id,
    action: "question.delete",
    entityType: "question",
    entityId: questionId,
    details: { title: deleted.title },
  });

  return NextResponse.json({ success: true });
}
