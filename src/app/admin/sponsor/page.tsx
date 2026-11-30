"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { sponsorGroups, useStore } from "@/lib/store";
import { RequireRole } from "@/components/app-shell";
import { SponsorSections } from "@/components/sponsor-sections";
import { AddSponsorship } from "@/components/add-sponsorship";
import { Button } from "@/components/ui/button";
import { isDone, isOverdue, nextMove } from "@/lib/rules";

function SponsorDetail() {
  const { state } = useStore();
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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/sponsors/" className="text-muted-foreground text-sm hover:underline">
          ← Sponsors
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            <PlusIcon /> Add package
          </Button>
        </div>
      </div>
      <SponsorSections
        sponsor={g.sponsor}
        sponsorships={g.sponsorships}
        audience="admin"
        subtitle={
          <span className="space-y-1">
            <span className="block">
              {done} of {g.items.length} approved · {overdue} overdue · {ddn} with DDN
            </span>
            <span className="flex flex-wrap gap-x-5 gap-y-1">
              {contacts.map((p) => (
                <span key={p.id}>
                  {p.name} · {p.email}
                </span>
              ))}
            </span>
          </span>
        }
      />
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
