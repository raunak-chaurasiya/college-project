import { LoadingState } from "@/components/ui/loading-state";

export default function QuestionLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <LoadingState
        label="Loading coding workspace"
        description="Syncing server timer, problem specification, and sample test cases."
        className="w-full max-w-md"
      />
    </div>
  );
}
