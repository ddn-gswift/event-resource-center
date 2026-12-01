"use client";

import { LockIcon } from "lucide-react";
import { activityOf, sponsorshipName, sponsorLiaison, itemsFor, useStore } from "@/lib/store";
import { ItemRows } from "@/components/item-rows";
import { PackageOverview } from "@/components/included";
import { LiaisonContact, LiaisonPicker } from "@/components/liaison";
import { FollowUpEmail } from "@/components/follow-up-email";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, isOverdue, isPopUnlocked } from "@/lib/rules";
import { cn } from "@/lib/utils";
import type { Sponsorship } from "@/lib/types";

function TaskHeading({ audience }: { audience: "admin" | "sponsor" }) {
  return <h3 className="mb-2 text-sm font-semibold tracking-wide uppercase">{audience === "sponsor" ? "Your tasks" : "Tasks"}</h3>;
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
  const { state, setRequiresPop, removeSponsorship, setSponsorLiaison, setPriority } = useStore();
  const liaison = sponsorLiaison(state, sponsor);
  const setLiaison = sponsorships.find((s) => s.liaisonId)?.liaisonId;
  const fallback = state.participants.find((p) => p.role === "admin" && p.adminType === "sponsors");
  const ev = state.events[0];
  const requiresPop = sponsorships.some((s) => s.requiresPop);
  const ids = new Set(sponsorships.map((s) => s.id));
  const brandFiles = state.deliverables.filter((d) => d.sponsorLevel && ids.has(d.ownerId));
  const popDelivery = state.deliverables.filter((d) => d.type === "pop_report" && ids.has(d.ownerId));
  const popOpen = isPopUnlocked(ev);
  const greyed = audience === "sponsor" && !popOpen;
  const packageName = (ownerId: string) => state.packages.find((p) => p.id === state.sponsorships.find((s) => s.id === ownerId)?.packageId)?.name;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{sponsor}</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="pb-2">
          {audience === "admin" ? (
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="w-full max-w-xs">
                <LiaisonPicker id={`liaison-${sponsor}`} value={setLiaison} defaultPerson={fallback} onChange={(id) => setSponsorLiaison(sponsor, id)} />
              </div>
              <FollowUpEmail sponsor={sponsor} people={state.participants.filter((p) => sponsorships.some((s) => s.contactIds.includes(p.id)))} />
            </div>
          ) : (
            <LiaisonContact person={liaison} />
          )}
        </CardContent>
        <CardContent className="space-y-2">
          <h3 className="text-lg font-semibold">Brand files</h3>
          <p className="text-muted-foreground text-sm">Your logos and brand guidelines. We use them for every package below, so send them once.</p>
          <ItemRows items={brandFiles} actionable={audience === "sponsor"} />
        </CardContent>
      </Card>

      {sponsorships.map((sh) => {
        const act = state.experiences.find((a) => a.id === sh.experienceId)!;
        const pk = state.packages.find((p) => p.id === sh.packageId);
        const items = itemsFor(state, sh.id).filter((d) => !d.sponsorLevel && d.type !== "pop_report");
        const overdue = items.filter((d) => isOverdue(d)).length;
        return (
          <Card key={sh.id} id={sh.id}>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-xl">
                    {sponsorshipName(state, pk?.name ?? act.name, sh)}
                    {sh.priority && <Badge variant="outline" className="border-action text-foreground ml-2 align-middle">First pick</Badge>}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {[activityOf(state, act)?.name, act.name, act.place].filter(Boolean).join(" · ")}
                    {sh.onSiteContact && ` · On site: ${sh.onSiteContact}`}
                    <span className="block">
                      {activityOf(state, act)?.venueName}, {activityOf(state, act)?.venueAddress}
                    </span>
                  </CardDescription>
                </div>
                {audience === "admin" && (
                  <div className="flex items-center gap-2">
                    {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
                    <label className="text-muted-foreground flex items-center gap-1.5 text-xs">
                      <input type="checkbox" checked={!!sh.priority} onChange={(e) => setPriority(sh.id, e.target.checked)} />
                      First pick
                    </label>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground"
                      onClick={() => confirm(`Remove ${pk?.name ?? "this package"} from ${sh.sponsor}? Its tasks go too.`) && removeSponsorship(sh.id)}
                    >
                      Remove
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <PackageOverview particulars={[...(pk?.particulars ?? []), ...sh.particulars]} samples={pk?.samples} />
              <div>
                <TaskHeading audience={audience} />
                <ItemRows items={items} actionable={audience === "sponsor"} />
              </div>
            </CardContent>
          </Card>
        );
      })}

      {(popDelivery.length > 0 || audience === "admin") && (
        <Card className={cn(greyed && "bg-muted/30")}>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <CardTitle className={cn("flex items-center gap-2 text-xl", greyed && "text-muted-foreground")}>
                {!popOpen && requiresPop && <LockIcon className="size-4" />}
                Proof of performance
              </CardTitle>
              {audience === "admin" && (
                <label className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm">
                  <input type="checkbox" checked={requiresPop} onChange={(e) => setRequiresPop(sponsor, e.target.checked)} />
                  Requires POP
                </label>
              )}
            </div>
            <CardDescription>
              {audience === "sponsor"
                ? popOpen
                  ? "Photos and video from the show, for each package."
                  : `Opens after the show ends on ${formatDate(ev.endDate)}. We'll post photos and video for each package here.`
                : !requiresPop
                  ? "Not needed. Tick Requires POP to add a POP request to each package and a place to send photos and video."
                  : popOpen
                    ? "Post photos and video for each package, then send them."
                    : `Upload any time. ${sponsor} can see these once the event is marked wrapped.`}
            </CardDescription>
          </CardHeader>
          <CardContent className={cn(popDelivery.length === 0 && "hidden")}>
            <div className={cn(greyed && "pointer-events-none opacity-60")} aria-disabled={greyed}>
              {/* Until it opens, sponsors see "After the show", whatever admins have already done. */}
              <ItemRows items={greyed ? popDelivery.map((d) => ({ ...d, status: "not_started" as const, submissions: [] })) : popDelivery} sublabel={(d) => packageName(d.ownerId)} />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
