"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { deliverablesFor, personName, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { GROUP_LABEL } from "@/components/add-person";
import { SessionSection } from "@/components/session-sections";
import { Card, CardContent } from "@/components/ui/card";
import { isDone, isOverdue, nextMove } from "@/lib/rules";

function SpeakerDetail() {
  const { state } = useStore();
  const id = useSearchParams().get("id");
  const p = state.participants.find((x) => x.id === id && x.role === "speaker");
  if (!p) return <p className="text-muted-foreground">Speaker not found. <Link className="underline" href="/admin/speakers/">Back to speakers</Link></p>;

  const items = deliverablesFor(state, p);
  const sessions = state.sessions.filter((s) => s.speakerIds.includes(p.id)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const owner = state.participants.find((x) => x.role === "admin" && x.owns === p.group);

  return (
    <>
      <Link href="/admin/speakers/" className="text-muted-foreground text-sm hover:underline">
        ← Speakers
      </Link>
      <div className="mt-2">
        <PageHeader
          title={p.name}
          description={`${p.title}, ${p.company} · ${items.filter(isDone).length} of ${items.length} approved · ${items.filter((d) => isOverdue(d)).length} overdue · ${items.filter((d) => nextMove(d) === "ddn").length} with DDN`}
        />
      </div>
      <div className="mb-6 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span>{p.email}</span>
        {p.group && <span className="text-muted-foreground">{GROUP_LABEL[p.group]}{owner && `, owned by ${personName(state, owner.id)}`}</span>}
      </div>
      {sessions.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Not on a session yet. Add them to one from the <Link className="underline" href="/admin/">Agenda</Link>.
        </p>
      ) : (
        <Card>
          <CardContent className="divide-y">
            {sessions.map((s) => (
              <SessionSection key={s.id} session={s} audience="admin" viewerId={p.id} />
            ))}
          </CardContent>
        </Card>
      )}
    </>
  );
}

export default function SpeakerPage() {
  return (
    <RequireRole role="admin">
      <React.Suspense fallback={null}>
        <SpeakerDetail />
      </React.Suspense>
    </RequireRole>
  );
}
