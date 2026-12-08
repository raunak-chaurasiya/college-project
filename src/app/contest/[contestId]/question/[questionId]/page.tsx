import { redirect } from "next/navigation";
import { CodingWorkspace } from "@/features/workspace/coding-workspace";
import { getQuestionWorkspaceData } from "@/features/workspace/question-workspace-data";
import { requireUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function QuestionPage({
  params,
}: {
  params: Promise<{ contestId: string; questionId: string }>;
}) {
  const { contestId, questionId } = await params;
  const { supabase, user } = await requireUser();
  const data = await getQuestionWorkspaceData(
    supabase,
    contestId,
    questionId,
    user.id,
  );

  if (!data) {
    redirect(`/contest/${contestId}`);
  }

  return <CodingWorkspace key={data.question.id} data={data} />;
}
