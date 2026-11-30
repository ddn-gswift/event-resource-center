"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { deliverablesFor, useStore } from "@/lib/store";
import { RequireRole, PageHeader } from "@/components/app-shell";
import { DueText, StatusBadge } from "@/components/status";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatTime, isOverdue, nextMove } from "@/lib/rules";
import type { Deliverable, Participant } from "@/lib/types";

function Portal() {
  const { state, me } = useStore();
  const params = useSearchParams();
  const asId = params.get("as");
  // Admins can preview any participant's page.
  const viewer: Participant | null = me?.role === "admin" && asId ? state.participants.find((p) => p.id === asId) ?? null : me;
  if (!viewer) return null;

  const sessions = state.sessions.filter((s) => s.speakerIds.includes(viewer.id)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const sponsorships = state.sponsorships.filter((s) => s.contactIds.includes(viewer.id));
  const items = deliverablesFor(state, viewer).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const open = items.filter((d) => nextMove(d) === "participant");
  const overdue = items.filter((d) => isOverdue(d));

  if (viewer.role === "admin") {
    return (
      <Alert>
        <AlertDescription>
          Admins work from the <Link className="underline" href="/admin/">deliverables board</Link>.
        </AlertDescription>
      </Alert>
    );
  }

  const ownerTitle = (d: Deliverable) => {
    if (d.ownerType === "session") return state.sessions.find((s) => s.id === d.ownerId)?.title ?? "";
    const sh = state.sponsorships.find((s) => s.id === d.ownerId);
    const pk = state.packages.find((p) => p.id === sh?.packageId);
    return `${sh?.sponsor}, ${pk?.name}`;
  };

  return (
    <div className="space-y-8">
      {me?.role === "admin" && (
        <Alert>
          <AlertDescription>
            Previewing as {viewer.name} ({viewer.company}). Items open in the admin view. <Link className="underline" href="/admin/people/">Back to People</Link>
          </AlertDescription>
        </Alert>
      )}
      <PageHeader
        title={`Hi ${viewer.name.split(" ")[0]}`}
        description={
          open.length === 0
            ? "Nothing is waiting on you right now."
            : `${open.length} item${open.length === 1 ? "" : "s"} waiting on you${overdue.length ? `, ${overdue.length} overdue` : ""}. Nearest deadline first.`
        }
      />

      <section>
        <h2 className="mb-3 text-lg font-semibold">What we need from you</h2>
        <Card className="py-0">
          <ul className="divide-y">
            {items.map((d) => (
              <li key={d.id}>
                <Link href={`/item/?id=${d.id}`} className="hover:bg-muted/50 flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{d.label}</div>
                    <div className="text-muted-foreground truncate text-sm">{ownerTitle(d)}</div>
                  </div>
                  <DueText d={d} />
                  <div className="w-48 text-right">
                    <StatusBadge d={d} />
                  </div>
                </Link>
              </li>
            ))}
            {items.length === 0 && <li className="text-muted-foreground px-4 py-6 text-sm">No deliverables yet.</li>}
          </ul>
        </Card>
      </section>

      {sessions.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">Your sessions</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {sessions.map((s) => {
              const act = state.activities.find((a) => a.id === s.activityId)!;
              const co = s.speakerIds.filter((id) => id !== viewer.id).map((id) => state.participants.find((p) => p.id === id)?.name);
              return (
                <Card key={s.id}>
                  <CardHeader>
                    <Badge variant="secondary">{act.name}</Badge>
                    <CardTitle className="mt-1">{s.title}</CardTitle>
                    <CardDescription>
                      {formatDate(s.date)}, {formatTime(s.start)} to {formatTime(s.end)} ({state.events[0].timezoneLabel})
                      <br />
                      {s.place}
                      {co.length > 0 && (
                        <>
                          <br />
                          With {co.join(", ")}
                        </>
                      )}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="mb-2 text-sm font-medium">Speaker guidelines</p>
                    <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
                      {act.guidelines.map((g) => (
                        <li key={g}>{g}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {sponsorships.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">What you bought</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {sponsorships.map((sh) => {
              const act = state.activities.find((a) => a.id === sh.activityId)!;
              const pk = state.packages.find((p) => p.id === sh.packageId)!;
              const contacts = sh.contactIds.map((id) => state.participants.find((p) => p.id === id)?.name).join(", ");
              return (
                <Card key={sh.id}>
                  <CardHeader>
                    <Badge variant="secondary">{act.name}</Badge>
                    <CardTitle className="mt-1">
                      {sh.sponsor}: {pk.name}
                    </CardTitle>
                    <CardDescription>
                      {act.place}
                      <br />
                      Contacts on this page: {contacts}
                      {sh.onSiteContact && (
                        <>
                          <br />
                          On site: {sh.onSiteContact}
                        </>
                      )}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <p className="mb-2 text-sm font-medium">Package particulars</p>
                    <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
                      {sh.particulars.map((g) => (
                        <li key={g}>{g}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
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
