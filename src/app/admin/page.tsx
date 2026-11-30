"use client";

import * as React from "react";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { sponsorGroups, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { AddSponsorship } from "@/components/add-sponsorship";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isDone, isOverdue, nextMove } from "@/lib/rules";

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
        description={`${groups.length} sponsors. ${totals.overdue} items overdue, ${totals.ddn} waiting on DDN.`}
        actions={
          <Button onClick={() => setAdding(true)}>
            <PlusIcon /> Add sponsorship
          </Button>
        }
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => {
          const done = g.items.filter(isDone).length;
          const overdue = g.items.filter((d) => isOverdue(d)).length;
          const ddn = g.items.filter((d) => nextMove(d) === "ddn").length;
          const pct = g.items.length ? Math.round((done / g.items.length) * 100) : 0;
          return (
            <Link key={g.sponsor} href={`/admin/sponsor/?s=${encodeURIComponent(g.sponsor)}`} className="group">
              <Card className="group-hover:border-foreground/30 h-full gap-4 transition-colors">
                <CardHeader>
                  <CardTitle>{g.sponsor}</CardTitle>
                  <CardDescription>{g.contactIds.map((id) => state.participants.find((p) => p.id === id)?.name).join(", ")}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-1">
                    {g.sponsorships.map((sh) => (
                      <Badge key={sh.id} variant="secondary">
                        {state.activities.find((a) => a.id === sh.activityId)?.name}
                      </Badge>
                    ))}
                  </div>
                  <div>
                    <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                      <div className="bg-primary h-full" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-muted-foreground mt-1.5 text-xs">
                      {done} of {g.items.length} approved
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
                    {ddn > 0 && <Badge variant="outline">{ddn} waiting on DDN</Badge>}
                    {overdue === 0 && ddn === 0 && <span className="text-muted-foreground text-xs">Nothing urgent</span>}
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
      <AddSponsorship open={adding} onOpenChange={setAdding} />
    </>
  );
}

export default function AdminHome() {
  return (
    <RequireRole role="admin">
      <SponsorsHome />
    </RequireRole>
  );
}
