"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ShieldCheck, UserCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { profileUpdateSchema } from "@/lib/validation";
import type { ProfileRole } from "@/types/database";

export type ProfileSummary = {
  id: string;
  full_name: string;
  student_number: string | null;
  email: string;
  program: string;
  academic_year: string;
  division: string | null;
  role: ProfileRole;
  created_at: string;
};

export function ProfilePanel({ initialProfile }: { initialProfile: ProfileSummary }) {
  const [profile, setProfile] = useState(initialProfile);
  const [fullName, setFullName] = useState(initialProfile.full_name);
  const [division, setDivision] = useState(initialProfile.division || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const parsed = profileUpdateSchema.safeParse({
      full_name: fullName,
      division,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "Check your profile inputs.");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json()) as {
        error?: string;
        profile?: ProfileSummary;
      };
      if (!response.ok || !data.profile) {
        setError(data.error || "Could not update profile.");
      } else {
        setProfile(data.profile);
        setFullName(data.profile.full_name);
        setDivision(data.profile.division || "");
        setSuccess("Profile updated.");
      }
    } catch {
      setError("Network error while updating profile.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-5">
        <CardHeader className="border-b border-border pb-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-muted-foreground">
              Verified Identity
            </span>
            <Badge variant={profile.role === "admin" ? "accent" : "success"}>
              {profile.role === "admin" ? (
                <ShieldCheck className="size-3" strokeWidth={1.75} />
              ) : (
                <UserCheck className="size-3" strokeWidth={1.75} />
              )}
              <span>{profile.role}</span>
            </Badge>
          </div>
          <CardTitle>{profile.full_name}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5 text-sm">
          <dl className="space-y-3">
            <div className="flex justify-between gap-3 border-b border-border pb-2.5">
              <dt className="text-muted-foreground">Roll / PRN</dt>
              <dd className="font-mono text-foreground">
                {profile.student_number || "Not assigned"}
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-border pb-2.5">
              <dt className="text-muted-foreground">Email</dt>
              <dd className="font-mono text-xs text-foreground">{profile.email}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-border pb-2.5">
              <dt className="text-muted-foreground">Course</dt>
              <dd className="text-foreground">{profile.program}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Year &amp; Division</dt>
              <dd className="font-mono text-foreground">
                {profile.academic_year}
                {profile.division ? ` · ${profile.division}` : ""}
              </dd>
            </div>
          </dl>

          {profile.role === "admin" && (
            <Button asChild variant="secondary" className="w-full">
              <Link href="/admin">Open Faculty Admin Panel</Link>
            </Button>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-7">
        <CardHeader className="border-b border-border pb-4">
          <CardTitle>Profile settings</CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          <form className="space-y-4" onSubmit={handleUpdate}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField label="Full name" htmlFor="profile-name" required>
                <Input
                  id="profile-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </FormField>
              <FormField label="Division" htmlFor="profile-division" required>
                <Input
                  id="profile-division"
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                />
              </FormField>
            </div>

            <p className="text-xs text-muted-foreground">
              Roll number, email, course, academic year, and role can only be
              modified by faculty administrators.
            </p>

            {error && (
              <p
                role="alert"
                className="rounded-md border border-error/30 bg-error/10 px-3 py-2 text-xs text-error"
              >
                {error}
              </p>
            )}
            {success && (
              <p
                role="status"
                className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-xs text-success"
              >
                {success}
              </p>
            )}

            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
