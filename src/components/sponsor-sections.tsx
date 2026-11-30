"use client";

import { LockIcon } from "lucide-react";
import { itemsFor, useStore } from "@/lib/store";
import { ItemRows } from "@/components/item-rows";
import { Badge } from "@/components/ui/badge";
import { formatDate, isOverdue, isPopUnlocked, nextMove } from "@/lib/rules";
import { cn } from "@/lib/utils";
import type { Sponsorship } from "@/lib/types";

const sectionGrid = "grid gap-6 py-6 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]";

/** One sponsor: brand files once, then each area (Demo zone, Convergence…), then proof of performance after the show. */
export function SponsorSections({ sponsorships, audience }: { sponsorships: Sponsorship[]; audience: "admin" | "sponsor" }) {
  const { state } = useStore();
  const ev = state.events[0];
  const ids = new Set(sponsorships.map((s) => s.id));
  const brandFiles = state.deliverables.filter((d) => d.sponsorLevel && ids.has(d.ownerId));
  const pop = state.deliverables.filter((d) => d.type === "pop_report" && ids.has(d.ownerId));
  const popOpen = isPopUnlocked(ev);
  const areaName = (ownerId: string) => state.activities.find((a) => a.id === state.sponsorships.find((s) => s.id === ownerId)?.activityId)?.name;

  return (
    <div className="divide-y">
      {brandFiles.length > 0 && (
        <section className={sectionGrid}>
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">Brand files</h3>
            <p className="text-muted-foreground text-sm">Logos and guidelines, sent once and used for every area below.</p>
          </div>
          <ItemRows items={brandFiles} />
        </section>
      )}

      {sponsorships.map((sh) => {
        const act = state.activities.find((a) => a.id === sh.activityId)!;
        const pk = state.packages.find((p) => p.id === sh.packageId);
        const items = itemsFor(state, sh.id).filter((d) => !d.sponsorLevel && d.type !== "pop_report");
        const open = items.filter((d) => nextMove(d) === "participant").length;
        const overdue = items.filter((d) => isOverdue(d)).length;
        const particulars = [...(pk?.particulars ?? []), ...sh.particulars];
        return (
          <section key={sh.id} id={sh.id} className={sectionGrid}>
            <div className="space-y-3">
              <div>
                <h3 className="text-lg font-semibold">{act.name}</h3>
                <p className="text-muted-foreground text-sm">
                  {pk?.name} · {act.place}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
                  {audience === "sponsor" && open > 0 && <Badge variant="outline">{open} waiting on you</Badge>}
                </div>
              </div>
              <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
                {particulars.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              {sh.onSiteContact && <p className="text-muted-foreground text-sm">On site: {sh.onSiteContact}</p>}
            </div>
            <ItemRows items={items} />
          </section>
        );
      })}

      {pop.length > 0 && (
        <section className={cn(sectionGrid, !popOpen && "opacity-60")}>
          <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              {!popOpen && <LockIcon className="size-4" />}
              Proof of performance
            </h3>
            <p className="text-muted-foreground text-sm">
              {popOpen
                ? audience === "admin"
                  ? "Post photos, video and reports for each area, then send them to the sponsor."
                  : "Photos, video and reports from the show, per area."
                : `Opens after the show ends on ${formatDate(ev.endDate)}. ${audience === "admin" ? "DDN posts photos, video and reports here for the sponsor." : "We'll post photos, video and reports here."}`}
            </p>
          </div>
          <div className={cn(!popOpen && "pointer-events-none")} aria-disabled={!popOpen}>
            <ItemRows items={pop} sublabel={(d) => areaName(d.ownerId)} />
          </div>
        </section>
      )}
    </div>
  );
}
