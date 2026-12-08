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

  const programFilter = url.searchParams.get("program") || "";
  const yearFilter = url.searchParams.get("academicYear") || "";
  const divisionFilter = (url.searchParams.get("division") || "").trim().toUpperCase();
  const trackFilter = url.searchParams.get("track") || "";
  const searchFilter = (url.searchParams.get("search") || "").trim().toLowerCase();

  const { data, error } = await adminDb
    .from("contest_participants")
    .select(
      "id,registered_at,started_at,expires_at,submission_status,tracks(name,title),profiles(full_name,student_number,email,program,academic_year,division)",
    )
    .eq("contest_id", contestId)
    .order("registered_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const participants = (data || [])
    .map((row) => ({
      id: row.id,
      full_name: row.profiles?.full_name || "",
      student_number: row.profiles?.student_number || "",
      email: row.profiles?.email || "",
      program: row.profiles?.program || "",
      study_year: row.profiles?.academic_year || "",
      division: row.profiles?.division || "",
      track: row.tracks?.title || "",
      track_code: row.tracks?.name || "",
      registered_at: row.registered_at,
      started_at: row.started_at,
      ends_at: row.expires_at,
      submission_status: row.submission_status,
    }))
    .filter((p) => {
      if (programFilter && p.program !== programFilter) return false;
      if (yearFilter && p.study_year !== yearFilter) return false;
      if (divisionFilter && p.division.toUpperCase() !== divisionFilter) return false;
      if (trackFilter && p.track_code !== trackFilter) return false;
      if (
        searchFilter &&
        !p.full_name.toLowerCase().includes(searchFilter) &&
        !p.student_number.toLowerCase().includes(searchFilter) &&
        !p.email.toLowerCase().includes(searchFilter)
      ) {
        return false;
      }
      return true;
    });

  return NextResponse.json(
    { participants },
    { headers: { "Cache-Control": "no-store" } },
  );
}
