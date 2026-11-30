"use client";

import { itemsFor, useStore } from "@/lib/store";
import { ItemRows } from "@/components/item-rows";
import { Badge } from "@/components/ui/badge";
import { isOverdue, nextMove } from "@/lib/rules";
import type { Sponsorship } from "@/lib/types";

/** One sponsor, broken down by area (Demo zone, Convergence…). Used by admins and by the sponsor's own page. */
export function SponsorSections({ sponsorships, audience }: { sponsorships: Sponsorship[]; audience: "admin" | "sponsor" }) {
  const { state } = useStore();
  const ids = new Set(sponsorships.map((s) => s.id));
  const brandFiles = state.deliverables.filter((d) => d.sponsorLevel && ids.has(d.ownerId)).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.label.localeCompare(b.label));
  const brandOverdue = brandFiles.filter((d) => isOverdue(d)).length;
  const brandOpen = brandFiles.filter((d) => nextMove(d) === "participant").length;
  return (
    <div className="divide-y">
      {brandFiles.length > 0 && (
        <section className="grid gap-6 py-6 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">Brand files</h3>
            <p className="text-muted-foreground text-sm">Sent once, used for every area below.</p>
            <div className="flex flex-wrap gap-1">
              {brandOverdue > 0 && <Badge variant="destructive">{brandOverdue} overdue</Badge>}
              {audience === "sponsor" && brandOpen > 0 && <Badge variant="outline">{brandOpen} waiting on you</Badge>}
            </div>
          </div>
          <ItemRows items={brandFiles} />
        </section>
      )}
      {sponsorships.map((sh) => {
        const act = state.activities.find((a) => a.id === sh.activityId)!;
        const pk = state.packages.find((p) => p.id === sh.packageId)!;
        const items = itemsFor(state, sh.id).filter((d) => !d.sponsorLevel);
        const open = items.filter((d) => nextMove(d) === "participant").length;
        const overdue = items.filter((d) => isOverdue(d)).length;
        return (
          <section key={sh.id} id={sh.id} className="grid gap-6 py-6 first:pt-0 last:pb-0 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="space-y-3">
              <div>
                <h3 className="text-lg font-semibold">{act.name}</h3>
                <p className="text-muted-foreground text-sm">
                  {pk.name} · {act.place}
                </p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
                  {audience === "sponsor" && open > 0 && <Badge variant="outline">{open} waiting on you</Badge>}
                </div>
              </div>
              <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
                {sh.particulars.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              {sh.onSiteContact && <p className="text-muted-foreground text-sm">On site: {sh.onSiteContact}</p>}
            </div>
            <ItemRows items={items} />
          </section>
        );
      })}
    </div>
  );
}
