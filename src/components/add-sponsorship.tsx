"use client";

import * as React from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { inventoryConflicts } from "@/lib/generate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { LiaisonPicker } from "@/components/liaison";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

/** Add a sold package to a sponsor. Checks the fixtures aren't already sold. */
export function AddSponsorship({ open, onOpenChange, sponsorName = "" }: { open: boolean; onOpenChange: (v: boolean) => void; sponsorName?: string }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a sponsorship</DialogTitle>
          <DialogDescription>Pick the sponsor and the package. The package sets what they get, their tasks and the due dates.</DialogDescription>
        </DialogHeader>
        {open && <AddForm sponsorName={sponsorName} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function AddForm({ sponsorName, onDone }: { sponsorName: string; onDone: () => void }) {
  const store = useStore();
  const { state } = store;
  const sponsorActivities = state.activities.filter((a) => a.usedBy === "Sponsors");
  const packages = state.packages.filter((p) => p.kind === "sponsor");
  const [sponsor, setSponsor] = React.useState(sponsorName);
  // Open on the first package that still has room.
  const [packageId, setPackageId] = React.useState((packages.find((p) => (p.options?.length ? p.options.some((o) => inventoryConflicts(state, p.id, o.name).length === 0) : inventoryConflicts(state, p.id).length === 0)) ?? packages[0])?.id ?? "");
  const pk = packages.find((p) => p.id === packageId);
  const [option, setOption] = React.useState<string | undefined>((pk?.options?.find((o) => inventoryConflicts(state, pk.id, o.name).length === 0) ?? pk?.options?.[0])?.name);
  const existing = state.sponsorships.find((s) => s.sponsor.toLowerCase() === sponsor.trim().toLowerCase());
  const [contactIds, setContactIds] = React.useState<string[]>(existing?.contactIds ?? []);
  const [extra, setExtra] = React.useState("");
  const [pop, setPop] = React.useState(false);
  const [liaisonId, setLiaisonId] = React.useState<string | undefined>();
  const [error, setError] = React.useState("");
  const contacts = state.participants.filter((p) => p.role === "sponsor_contact");
  const sponsors = [...new Set(state.sponsorships.map((s) => s.sponsor))];
  const clash = pk ? inventoryConflicts(state, pk.id, option) : [];

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const r = store.addSponsorship({ sponsor: existing?.sponsor ?? sponsor.trim(), packageId, contactIds, extra: extra.trim() || undefined, requiresPop: pop, option, liaisonId });
        if (r.error) setError(r.error);
        else onDone();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="sponsor">Sponsor</Label>
        <Input
          id="sponsor"
          list="sponsor-names"
          required
          value={sponsor}
          onChange={(e) => {
            setSponsor(e.target.value);
            // A sponsor we already have brings its contacts with it.
            const match = state.sponsorships.find((x) => x.sponsor.toLowerCase() === e.target.value.trim().toLowerCase());
            if (match && contactIds.length === 0) setContactIds(match.contactIds);
          }}
          placeholder="Company name"
        />
        <datalist id="sponsor-names">
          {sponsors.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pkg">Package</Label>
        <NativeSelect
          id="pkg"
          value={packageId}
          onChange={(e) => {
            setPackageId(e.target.value);
            // Start on the first side that's still free.
            const next = packages.find((p) => p.id === e.target.value);
            setOption((next?.options?.find((o) => inventoryConflicts(state, next.id, o.name).length === 0) ?? next?.options?.[0])?.name);
            setError("");
          }}
        >
          {sponsorActivities.map((a) => (
            <optgroup key={a.id} label={a.name}>
              {packages
                .filter((p) => p.activityId === a.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </NativeSelect>
      </div>
      {pk?.options?.length ? (
        <div className="space-y-1.5">
          <Label htmlFor="opt">{pk.optionLabel ?? "Option"}</Label>
          <NativeSelect id="opt" value={option} onChange={(e) => setOption(e.target.value)}>
            {pk.options.map((o) => {
              const sold = inventoryConflicts(state, pk.id, o.name).length > 0;
              return (
                <option key={o.name} value={o.name} disabled={sold}>
                  {o.name}
                  {sold ? " (sold)" : ""}
                </option>
              );
            })}
          </NativeSelect>
        </div>
      ) : null}
      {clash.length > 0 && <p className="text-destructive text-sm">Already sold: {clash.map((f) => f.name).join(", ")}.</p>}
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Contacts</legend>
        <div className="grid max-h-44 gap-1 sm:grid-cols-2 overflow-y-auto rounded-md border p-2">
          {contacts.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={contactIds.includes(p.id)} onChange={(e) => setContactIds(e.target.checked ? [...contactIds, p.id] : contactIds.filter((x) => x !== p.id))} />
              {p.name} <span className="text-muted-foreground text-xs">{p.company}</span>
            </label>
          ))}
        </div>
        <p className="text-muted-foreground text-xs">
          New contacts are added under <Link className="underline" href="/admin/settings/">Setup, People</Link>.
        </p>
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="extra">Anything specific to this sponsor (optional)</Label>
        <Textarea id="extra" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="For example: two extra screens in their contract." />
      </div>
      {existing ? (
        <p className="text-muted-foreground text-xs">
          {existing.sponsor} {existing.requiresPop ? "requires" : "doesn't require"} proof of performance. This package follows that.
        </p>
      ) : (
        <>
          <LiaisonPicker id="new-liaison" value={liaisonId} defaultPerson={state.participants.find((p) => p.role === "admin" && p.adminType === "sponsors")} onChange={setLiaisonId} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={pop} onChange={(e) => setPop(e.target.checked)} />
            Requires proof of performance
          </label>
        </>
      )}
      {error && <p className="text-destructive text-sm">{error}</p>}
      <DialogFooter>
        <Button type="submit" disabled={!sponsor.trim() || contactIds.length === 0 || clash.length > 0}>
          Add sponsorship
        </Button>
      </DialogFooter>
    </form>
  );
}
