"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { deliverablesFor, sponsorGroups, useStore } from "@/lib/store";
import { RequireRole, PageHeader } from "@/components/app-shell";
import { SponsorSections } from "@/components/sponsor-sections";
import { SessionSection } from "@/components/session-sections";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { dueLabel, formatDate, isOverdue, nextMove } from "@/lib/rules";
import type { Participant } from "@/lib/types";

function Portal() {
  const { state, me } = useStore();
  const asId = useSearchParams().get("as");
  // Admins can preview any participant's page.
  const viewer: Participant | null = me?.role === "admin" && asId ? state.participants.find((p) => p.id === asId) ?? null : me;
  if (!viewer) return null;

  if (viewer.role === "admin") {
    return (
      <Alert>
        <AlertDescription>
          Admins work from the <Link className="underline" href="/admin/sponsors/">Sponsors</Link> and <Link className="underline" href="/admin/speakers/">Speakers</Link> pages.
        </AlertDescription>
      </Alert>
    );
  }

  const items = deliverablesFor(state, viewer);
  const open = items.filter((d) => nextMove(d) === "participant").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdue = items.filter((d) => isOverdue(d));
  const nearest = open[0];

  const sessions = state.sessions.filter((s) => s.speakerIds.includes(viewer.id)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const myShIds = new Set(state.sponsorships.filter((s) => s.contactIds.includes(viewer.id)).map((s) => s.id));
  const groups = sponsorGroups(state, myShIds);

  return (
    <div className="space-y-6">
      {me?.role === "admin" && asId && (
        <Alert>
          <AlertDescription>
            Previewing as {viewer.name} ({viewer.company}). Items open in the admin view.
          </AlertDescription>
        </Alert>
      )}
      <PageHeader
        title={`Hi ${viewer.name.split(" ")[0]}`}
        description={
          open.length === 0
            ? "Nothing is waiting on you right now."
            : `${open.length} item${open.length === 1 ? "" : "s"} waiting on you${overdue.length ? `, ${overdue.length} overdue` : ""}. Next due: ${nearest.label}, ${formatDate(nearest.dueDate)} (${dueLabel(nearest.dueDate).toLowerCase()}).`
        }
      />

      {groups.map((g) => (
        <Card key={g.sponsor}>
          <CardHeader>
            <CardTitle className="text-xl">{g.sponsor}</CardTitle>
            <CardDescription>
              What you&apos;ve booked and what we need from you for each area. {g.contactIds.length > 1 ? `${g.contactIds.map((id) => state.participants.find((p) => p.id === id)?.name).join(" and ")} both see this page.` : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SponsorSections sponsorships={g.sponsorships} audience="sponsor" />
          </CardContent>
        </Card>
      ))}

      {sessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Your session{sessions.length > 1 ? "s" : ""}</CardTitle>
            <CardDescription>Times are {state.events[0].timezoneLabel}.</CardDescription>
          </CardHeader>
          <CardContent className="divide-y">
            {sessions.map((s) => (
              <div key={s.id} className="pt-6 first:pt-0">
                <p className="text-muted-foreground mb-2 text-sm font-medium">{formatDate(s.date, { weekday: "long", month: "long", day: "numeric" })}</p>
                <SessionSection session={s} audience="speaker" viewerId={viewer.id} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function PortalPage() {
  return (
    <RequireRole>
      <React.Suspense fallback={null}>
        <Portal />
      </React.Suspense>
    </RequireRole>
  );
}
