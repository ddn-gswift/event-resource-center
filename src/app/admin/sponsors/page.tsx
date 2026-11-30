"use client";

import * as React from "react";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { sponsorGroups, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { AddSponsorship } from "@/components/add-sponsorship";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { formatDate, isDone, isOverdue, isPopUnlocked, nextMove } from "@/lib/rules";

function SponsorsHome() {
  const { state } = useStore();
  const [adding, setAdding] = React.useState(false);
  const groups = sponsorGroups(state);

  const totals = {
    overdue: groups.reduce((n, g) => n + g.items.filter((d) => isOverdue(d)).length, 0),
    ddn: groups.reduce((n, g) => n + g.items.filter((d) => nextMove(d) === "ddn").length, 0),
  };

  return (
    <>
      <PageHeader
        title="Sponsors"
        description={`${groups.length} sponsors. ${totals.overdue} items overdue, ${totals.ddn} with DDN.`}
        actions={
          <Button onClick={() => setAdding(true)}>
            <PlusIcon /> Add package
          </Button>
        }
      />
      <PopStrip />
      <div className="space-y-3">
        {groups.map((g) => {
          const done = g.items.filter(isDone).length;
          const overdue = g.items.filter((d) => isOverdue(d)).length;
          const ddn = g.items.filter((d) => nextMove(d) === "ddn").length;
          const pct = g.items.length ? Math.round((done / g.items.length) * 100) : 0;
          const pop = g.sponsorships.some((s) => s.requiresPop);
          return (
            <Link key={g.sponsor} href={`/admin/sponsor/?s=${encodeURIComponent(g.sponsor)}`} className="group block">
              <Card className="group-hover:border-foreground/30 px-6 py-5 transition-colors">
                <div className="grid items-center gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
                  <div>
                    <p className="text-lg font-semibold">{g.sponsor}</p>
                    <p className="text-muted-foreground text-sm">{g.contactIds.map((id) => state.participants.find((p) => p.id === id)?.name).join(", ")}</p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {g.sponsorships.map((sh) => (
                      <Badge key={sh.id} variant="secondary">
                        {state.activities.find((a) => a.id === sh.activityId)?.name}
                      </Badge>
                    ))}
                    {pop && <Badge variant="outline">Requires POP</Badge>}
                  </div>
                  <div className="space-y-1.5">
                    <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                      <div className="bg-primary h-full" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex flex-wrap items-center gap-1 text-xs">
                      <span className="text-muted-foreground mr-1">
                        {done} of {g.items.length} approved
                      </span>
                      {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
                      {ddn > 0 && <Badge variant="outline">{ddn} with DDN</Badge>}
                    </div>
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>
      <AddSponsorship open={adding} onOpenChange={setAdding} />
    </>
  );
}

/** The wrap switch sits with POP: until the event wraps, sponsors and speakers can't see their POP. */
function PopStrip() {
  const { state, setWrapped } = useStore();
  const ev = state.events[0];
  const open = isPopUnlocked(ev);
  return (
    <div className="bg-muted/40 mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm">
      <span>
        <span className="font-medium">Proof of performance: </span>
        {open
          ? ev.wrapped
            ? "the event is wrapped. Sponsors and speakers can see the POP you've sent."
            : "the show is over. Sponsors and speakers can see the POP you've sent."
          : `hidden from sponsors and speakers until the event wraps (${formatDate(ev.endDate)}). You can upload any time.`}
      </span>
      <Button variant={ev.wrapped ? "outline" : "default"} size="sm" onClick={() => setWrapped(!ev.wrapped)}>
        {ev.wrapped ? "Undo wrap" : "Mark event wrapped"}
      </Button>
    </div>
  );
}

export default function AdminHome() {
  return (
    <RequireRole role="admin">
      <SponsorsHome />
    </RequireRole>
  );
}
