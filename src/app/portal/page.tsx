"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { speakerLiaison, deliverablesFor, sponsorGroups, useStore } from "@/lib/store";
import { RequireRole, PageHeader } from "@/components/app-shell";
import { SponsorSections } from "@/components/sponsor-sections";
import { SessionSection } from "@/components/session-sections";
import { SpeakerAgenda } from "@/components/speaker-agenda";
import { LiaisonContact } from "@/components/liaison";
import { Card, CardContent } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { dueLabel, isOverdue, nextMove } from "@/lib/rules";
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
          Admins work from the <Link className="underline" href="/admin/">Agenda</Link>.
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
            ? "You're all done for now."
            : `${open.length} to do${overdue.length ? `, ${overdue.length} overdue` : ""}. Next up: ${nearest.label}, ${dueLabel(nearest.dueDate).toLowerCase()}.`
        }
      />

      {groups.map((g) => (
        <SponsorSections
          key={g.sponsor}
          sponsor={g.sponsor}
          sponsorships={g.sponsorships}
          audience="sponsor"
          subtitle={
            g.contactIds.length > 1 ? `${g.contactIds.map((id) => state.participants.find((p) => p.id === id)?.name).join(" and ")} both see this page.` : undefined
          }
        />
      ))}

      {sessions.length > 0 && (
        <Card>
          <CardContent>
            <LiaisonContact person={speakerLiaison(state, viewer)} />
          </CardContent>
        </Card>
      )}

      {sessions.map((s) => (
        <Card key={s.id}>
          <CardContent>
            <SessionSection session={s} audience="speaker" viewerId={viewer.id} />
          </CardContent>
        </Card>
      ))}

      {sessions.length > 0 && <SpeakerAgenda viewer={viewer} />}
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
