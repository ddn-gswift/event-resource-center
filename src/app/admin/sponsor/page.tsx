"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { sponsorGroups, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { SponsorSections } from "@/components/sponsor-sections";
import { AddSponsorship } from "@/components/add-sponsorship";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { isDone, isOverdue, nextMove } from "@/lib/rules";

function SponsorDetail() {
  const { state, canSwitch, switchTo, setRequiresPop } = useStore();
  const router = useRouter();
  const name = useSearchParams().get("s") ?? "";
  const g = sponsorGroups(state).find((x) => x.sponsor === name);
  const [adding, setAdding] = React.useState(false);

  if (!g) return <p className="text-muted-foreground">Sponsor not found. <Link className="underline" href="/admin/sponsors/">Back to sponsors</Link></p>;

  const done = g.items.filter(isDone).length;
  const overdue = g.items.filter((d) => isOverdue(d)).length;
  const ddn = g.items.filter((d) => nextMove(d) === "ddn").length;
  const contacts = g.contactIds.map((id) => state.participants.find((p) => p.id === id)!).filter(Boolean);

  return (
    <>
      <Link href="/admin/sponsors/" className="text-muted-foreground text-sm hover:underline">
        ← Sponsors
      </Link>
      <div className="mt-2">
        <PageHeader
          title={g.sponsor}
          description={`${done} of ${g.items.length} approved · ${overdue} overdue · ${ddn} with DDN`}
          actions={
            <Button variant="outline" onClick={() => setAdding(true)}>
              <PlusIcon /> Add area
            </Button>
          }
        />
      </div>
      <label className="mb-4 flex w-fit cursor-pointer items-start gap-3 rounded-lg border px-4 py-3">
        <input type="checkbox" className="mt-1" checked={g.sponsorships.some((s) => s.requiresPop)} onChange={(e) => setRequiresPop(g.sponsor, e.target.checked)} />
        <span className="text-sm">
          <span className="font-medium">Requires proof of performance</span>
          <span className="text-muted-foreground block">Adds a one-line POP request before the show, and a place to send photos and video after it.</span>
        </span>
      </label>
      <div className="mb-6 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {contacts.map((p) => (
          <span key={p.id}>
            {p.name} <span className="text-muted-foreground">{p.title} · {p.email}</span>
            {canSwitch && (
              <button className="ml-2 text-xs underline underline-offset-2" onClick={() => {
                  switchTo(p.id);
                  router.push("/portal/");
                }}>
                View as
              </button>
            )}
          </span>
        ))}
      </div>
      <Card>
        <CardContent>
          <SponsorSections sponsorships={g.sponsorships} audience="admin" />
        </CardContent>
      </Card>
      <AddSponsorship key={g.sponsor} open={adding} onOpenChange={setAdding} sponsorName={g.sponsor} />
    </>
  );
}

export default function SponsorPage() {
  return (
    <RequireRole role="admin">
      <React.Suspense fallback={null}>
        <SponsorDetail />
      </React.Suspense>
    </RequireRole>
  );
}
