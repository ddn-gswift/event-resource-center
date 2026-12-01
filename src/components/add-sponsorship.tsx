"use client";

import * as React from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function AddSponsorship({ open, onOpenChange, sponsorName = "" }: { open: boolean; onOpenChange: (v: boolean) => void; sponsorName?: string }) {
  const store = useStore();
  const { state } = store;
  const [sponsor, setSponsor] = React.useState(sponsorName);
  const sponsorPackages = state.packages.filter((p) => p.kind === "sponsor");
  const [packageId, setPackageId] = React.useState(sponsorPackages[0]?.id ?? "");
  const [contactIds, setContactIds] = React.useState<string[]>([]);
  const [extra, setExtra] = React.useState("");
  const [pop, setPop] = React.useState(false);
  const existing = state.sponsorships.find((s) => s.sponsor.toLowerCase() === sponsor.trim().toLowerCase());
  const pk = state.packages.find((p) => p.id === packageId);
  const contacts = state.participants.filter((p) => p.role === "sponsor_contact");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a package</DialogTitle>
          <DialogDescription>The package sets what they get, what they owe and the due dates. Every contact sees the same page.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            store.addSponsorship({ sponsor: existing?.sponsor ?? sponsor.trim(), packageId, contactIds, extra: extra.trim() || undefined, requiresPop: pop });
            setSponsor("");
            setContactIds([]);
            setExtra("");
            onOpenChange(false);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="sponsor">Sponsor</Label>
            <Input id="sponsor" required value={sponsor} onChange={(e) => setSponsor(e.target.value)} placeholder="Company name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pkg">Package</Label>
            <NativeSelect id="pkg" value={packageId} onChange={(e) => setPackageId(e.target.value)}>
              {sponsorPackages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({state.activities.find((a) => a.id === p.activityId)?.name})
                </option>
              ))}
            </NativeSelect>
          </div>
          {pk && (
            <div className="bg-muted/50 rounded-md p-3 text-sm">
              <p className="mb-1 font-medium">Creates</p>
              <ul className="text-muted-foreground list-disc pl-5">
                {pk.deliverables.map((d) => (
                  <li key={d.label}>{d.label}</li>
                ))}
              </ul>
            </div>
          )}
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Contacts</legend>
            <div className="grid max-h-36 grid-cols-2 gap-1 overflow-y-auto rounded-md border p-2">
              {contacts.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={contactIds.includes(p.id)}
                    onChange={(e) => setContactIds(e.target.checked ? [...contactIds, p.id] : contactIds.filter((x) => x !== p.id))}
                  />
                  {p.name} <span className="text-muted-foreground text-xs">{p.company}</span>
                </label>
              ))}
            </div>
            <p className="text-muted-foreground text-xs">
              New contacts are added on the <Link className="underline" href="/admin/settings/">Admin</Link> tab.
            </p>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="extra">Extra particulars (optional)</Label>
            <Textarea id="extra" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="For example: Floor 2, Deco Supper Club." />
          </div>
          {existing ? (
            <p className="text-muted-foreground text-xs">
              {existing.sponsor} already {existing.requiresPop ? "requires" : "doesn't require"} proof of performance. This area follows that.
            </p>
          ) : (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={pop} onChange={(e) => setPop(e.target.checked)} />
              Requires proof of performance
            </label>
          )}
          <DialogFooter>
            <Button type="submit" disabled={!sponsor.trim() || contactIds.length === 0}>
              Add sponsorship
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

