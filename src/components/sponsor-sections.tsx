"use client";

import { LockIcon } from "lucide-react";
import { itemsFor, useStore } from "@/lib/store";
import { ItemRows } from "@/components/item-rows";
import { Included } from "@/components/included";
import { Badge } from "@/components/ui/badge";
import { formatDate, isOverdue, isPopUnlocked, nextMove } from "@/lib/rules";
import { cn } from "@/lib/utils";
import type { Sponsorship } from "@/lib/types";

function TaskHeading({ audience }: { audience: "admin" | "sponsor" }) {
  return <p className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">{audience === "sponsor" ? "What we need from you" : "What they owe us"}</p>;
}

/** One sponsor: brand files once, then each area with what's included and what we need, then POP if they asked for it. */
export function SponsorSections({ sponsorships, audience }: { sponsorships: Sponsorship[]; audience: "admin" | "sponsor" }) {
  const { state } = useStore();
  const ev = state.events[0];
  const ids = new Set(sponsorships.map((s) => s.id));
  const brandFiles = state.deliverables.filter((d) => d.type === "brand_kit" && ids.has(d.ownerId));
  const popRequest = state.deliverables.filter((d) => d.type === "pop_form" && ids.has(d.ownerId));
  const popDelivery = state.deliverables.filter((d) => d.type === "pop_report" && ids.has(d.ownerId));
  const popOpen = isPopUnlocked(ev);

  return (
    <div className="divide-y">
      {sponsorships.map((sh) => {
        const act = state.activities.find((a) => a.id === sh.activityId)!;
        const pk = state.packages.find((p) => p.id === sh.packageId);
        const items = itemsFor(state, sh.id).filter((d) => !d.sponsorLevel);
        const open = items.filter((d) => nextMove(d) === "participant").length;
        const overdue = items.filter((d) => isOverdue(d)).length;
        return (
          <section key={sh.id} id={sh.id} className="space-y-4 py-6 first:pt-0">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-xl font-semibold">{act.name}</h3>
                <p className="text-muted-foreground text-sm">
                  {pk?.name} · {act.place}
                  {sh.onSiteContact && ` · On site: ${sh.onSiteContact}`}
                </p>
              </div>
              <div className="flex gap-1">
                {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
                {audience === "sponsor" && open > 0 && <Badge variant="outline">{open} waiting on you</Badge>}
              </div>
            </div>
            <Included items={[...(pk?.particulars ?? []), ...sh.particulars]} />
            <div>
              <TaskHeading audience={audience} />
              <ItemRows items={items} />
            </div>
          </section>
        );
      })}

      {brandFiles.length > 0 && (
        <section className="space-y-3 py-6">
          <div>
            <h3 className="text-xl font-semibold">Brand files</h3>
            <p className="text-muted-foreground text-sm">Your logos and brand guidelines. Send them once and we use them for every area above.</p>
          </div>
          <ItemRows items={brandFiles} />
        </section>
      )}

      {(popRequest.length > 0 || popDelivery.length > 0) && (
        <section className="space-y-3 py-6 last:pb-0">
          <div>
            <h3 className="text-xl font-semibold">Proof of performance</h3>
            <p className="text-muted-foreground text-sm">
              {audience === "sponsor" ? "Tell us what you need to see after the show. We'll shoot it and post the photos and video here." : "What the sponsor asked to see, and the files we send after the show."}
            </p>
          </div>
          <ItemRows items={popRequest} />
          <div className={cn(!popOpen && "pointer-events-none opacity-60")} aria-disabled={!popOpen}>
            {!popOpen && (
              <p className="text-muted-foreground mb-2 flex items-center gap-1.5 text-xs">
                <LockIcon className="size-3.5" /> Opens after the show ends on {formatDate(ev.endDate)}
              </p>
            )}
            <ItemRows items={popDelivery} />
          </div>
        </section>
      )}
    </div>
  );
}
