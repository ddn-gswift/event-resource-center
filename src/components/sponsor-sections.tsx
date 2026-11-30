"use client";

import { LockIcon } from "lucide-react";
import { itemsFor, useStore } from "@/lib/store";
import { ItemRows } from "@/components/item-rows";
import { Included } from "@/components/included";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, isOverdue, isPopUnlocked, nextMove } from "@/lib/rules";
import { cn } from "@/lib/utils";
import type { Sponsorship } from "@/lib/types";

function TaskHeading({ audience }: { audience: "admin" | "sponsor" }) {
  return <p className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">{audience === "sponsor" ? "Your tasks" : "Tasks"}</p>;
}

/**
 * One sponsor as a stack of blocks: the sponsor and its brand files, then one block per package
 * (what's included, then tasks, including the POP request), then proof of performance by package.
 */
export function SponsorSections({
  sponsor,
  sponsorships,
  audience,
  subtitle,
}: {
  sponsor: string;
  sponsorships: Sponsorship[];
  audience: "admin" | "sponsor";
  subtitle?: React.ReactNode;
}) {
  const { state } = useStore();
  const ev = state.events[0];
  const ids = new Set(sponsorships.map((s) => s.id));
  const brandFiles = state.deliverables.filter((d) => d.sponsorLevel && ids.has(d.ownerId));
  const popDelivery = state.deliverables.filter((d) => d.type === "pop_report" && ids.has(d.ownerId));
  const popOpen = isPopUnlocked(ev);
  const greyed = audience === "sponsor" && !popOpen;
  const areaName = (ownerId: string) => state.activities.find((a) => a.id === state.sponsorships.find((s) => s.id === ownerId)?.activityId)?.name;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{sponsor}</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="font-semibold">Brand files</p>
          <p className="text-muted-foreground text-sm">Your logos and brand guidelines. We use them for every package below, so send them once.</p>
          <ItemRows items={brandFiles} />
        </CardContent>
      </Card>

      {sponsorships.map((sh) => {
        const act = state.activities.find((a) => a.id === sh.activityId)!;
        const pk = state.packages.find((p) => p.id === sh.packageId);
        const items = itemsFor(state, sh.id).filter((d) => !d.sponsorLevel && d.type !== "pop_report");
        const open = items.filter((d) => nextMove(d) === "participant").length;
        const overdue = items.filter((d) => isOverdue(d)).length;
        return (
          <Card key={sh.id} id={sh.id}>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-xl">{pk?.name ?? act.name}</CardTitle>
                  <CardDescription className="mt-1">
                    {act.name} · {act.place}
                    {sh.onSiteContact && ` · On site: ${sh.onSiteContact}`}
                  </CardDescription>
                </div>
                <div className="flex gap-1">
                  {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
                  {audience === "sponsor" && open > 0 && <Badge variant="outline">{open} waiting on you</Badge>}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <Included items={[...(pk?.particulars ?? []), ...sh.particulars]} />
              <div>
                <TaskHeading audience={audience} />
                <ItemRows items={items} />
              </div>
            </CardContent>
          </Card>
        );
      })}

      {popDelivery.length > 0 && (
        <Card className={cn(greyed && "bg-muted/30")}>
          <CardHeader>
            <CardTitle className={cn("flex items-center gap-2 text-xl", greyed && "text-muted-foreground")}>
              {!popOpen && <LockIcon className="size-4" />}
              Proof of performance
            </CardTitle>
            <CardDescription>
              {audience === "sponsor"
                ? popOpen
                  ? "Photos and video from the show, for each package."
                  : `Opens after the show ends on ${formatDate(ev.endDate)}. We'll post photos and video for each package here.`
                : popOpen
                  ? "Post photos and video for each package, then send them."
                  : `Upload any time. ${sponsor} can see these once the event is marked wrapped.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className={cn(greyed && "pointer-events-none opacity-60")} aria-disabled={greyed}>
              {/* Until it opens, sponsors see "After the show", whatever admins have already done. */}
              <ItemRows items={greyed ? popDelivery.map((d) => ({ ...d, status: "not_started" as const, submissions: [] })) : popDelivery} sublabel={(d) => areaName(d.ownerId)} />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
