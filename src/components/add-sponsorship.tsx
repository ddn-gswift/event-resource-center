"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";
import { useStore } from "@/lib/store";
import { inventoryConflicts } from "@/lib/generate";
import { formatDate } from "@/lib/rules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { LiaisonPicker } from "@/components/liaison";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { PackageTemplate } from "@/lib/types";

const NEW = "__new__";

/** Add a sold package to a sponsor. Checks the fixtures are free, on the day for packages sold by the day. */
export function AddSponsorship({ open, onOpenChange, sponsorName = "" }: { open: boolean; onOpenChange: (v: boolean) => void; sponsorName?: string }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a sponsorship</DialogTitle>
          <DialogDescription>The package sets what they get, their tasks and the due dates.</DialogDescription>
        </DialogHeader>
        {open && <AddForm sponsorName={sponsorName} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function AddForm({ sponsorName, onDone }: { sponsorName: string; onDone: () => void }) {
  const store = useStore();
  const { state } = store;
  // Sponsors are the companies with sponsorships or sponsor contacts.
  const sponsors = [...new Set([...state.sponsorships.map((s) => s.sponsor), ...state.participants.filter((p) => p.role === "sponsor_contact").map((p) => p.company)])].sort();
  const sponsorActivities = state.activities.filter((a) => a.usedBy === "Sponsors");
  const packages = state.packages.filter((p) => p.kind === "sponsor");

  const [choice, setChoice] = React.useState(sponsorName || "");
  const [newName, setNewName] = React.useState("");
  const sponsor = choice === NEW ? newName.trim() : choice;
  const existing = state.sponsorships.find((s) => s.sponsor === sponsor);

  const daysOf = (pk?: PackageTemplate) => (pk?.perDay ? (state.activities.find((a) => a.id === pk.activityId)?.schedule.map((b) => b.date) ?? []) : []);
  const free = (pk: PackageTemplate, option?: string, date?: string) => inventoryConflicts(state, pk.id, option, undefined, date).length === 0;
  const firstOpen = (pk: PackageTemplate) => {
    const days = daysOf(pk);
    for (const d of days.length ? days : [undefined]) {
      const opts = pk.options?.length ? pk.options.map((o) => o.name) : [undefined];
      for (const o of opts) if (free(pk, o, d)) return { date: d, option: o, open: true };
    }
    return { date: days[0], option: pk.options?.[0]?.name, open: false };
  };

  const startPk = packages.find((p) => firstOpen(p).open) ?? packages[0];
  const [packageId, setPackageId] = React.useState(startPk?.id ?? "");
  const pk = packages.find((p) => p.id === packageId);
  const [date, setDate] = React.useState<string | undefined>(startPk ? firstOpen(startPk).date : undefined);
  const [option, setOption] = React.useState<string | undefined>(startPk ? firstOpen(startPk).option : undefined);

  const contacts = state.participants.filter((p) => p.role === "sponsor_contact" && !!sponsor && p.company.toLowerCase() === sponsor.toLowerCase());
  const [contactIds, setContactIds] = React.useState<string[]>(() => state.sponsorships.find((x) => x.sponsor === sponsorName)?.contactIds ?? []);
  const chosen = contactIds.filter((id) => contacts.some((c) => c.id === id));
  const [adding, setAdding] = React.useState(false);
  const [nc, setNc] = React.useState({ name: "", title: "", email: "" });
  const [extra, setExtra] = React.useState("");
  const [pop, setPop] = React.useState(false);
  const [liaisonId, setLiaisonId] = React.useState<string | undefined>();
  const [error, setError] = React.useState("");
  const clash = pk ? inventoryConflicts(state, pk.id, option, undefined, date) : [];

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const r = store.addSponsorship({ sponsor, packageId, contactIds: chosen, extra: extra.trim() || undefined, requiresPop: pop, option, liaisonId, date });
        if (r.error) setError(r.error);
        else onDone();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="sponsor">Sponsor</Label>
        <NativeSelect
          id="sponsor"
          required
          value={choice}
          onChange={(e) => {
            setChoice(e.target.value);
            const match = state.sponsorships.find((x) => x.sponsor === e.target.value);
            setContactIds(match?.contactIds ?? state.participants.filter((p) => p.role === "sponsor_contact" && p.company === e.target.value).map((p) => p.id));
          }}
        >
          <option value="" disabled>
            Choose a sponsor
          </option>
          {sponsors.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
          <option value={NEW}>New sponsor…</option>
        </NativeSelect>
        {choice === NEW && <Input aria-label="New sponsor name" required autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Company name" />}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pkg">Package</Label>
        <NativeSelect
          id="pkg"
          value={packageId}
          onChange={(e) => {
            const next = packages.find((p) => p.id === e.target.value);
            setPackageId(e.target.value);
            if (next) {
              const o = firstOpen(next);
              setDate(o.date);
              setOption(o.option);
            }
            setError("");
          }}
        >
          {sponsorActivities.map((a) => (
            <optgroup key={a.id} label={`${a.name} (${a.venue})`}>
              {packages
                .filter((p) => p.activityId === a.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.perDay ? ", by the day" : ""}
                  </option>
                ))}
            </optgroup>
          ))}
        </NativeSelect>
      </div>

      {pk?.perDay && (
        <div className="space-y-1.5">
          <Label htmlFor="day">Day</Label>
          <NativeSelect id="day" value={date} onChange={(e) => setDate(e.target.value)}>
            {daysOf(pk).map((d) => {
              const open = pk.options?.length ? pk.options.some((o) => free(pk, o.name, d)) : free(pk, undefined, d);
              return (
                <option key={d} value={d} disabled={!open}>
                  {formatDate(d, { weekday: "long", month: "short", day: "numeric" })}
                  {open ? "" : " (sold)"}
                </option>
              );
            })}
          </NativeSelect>
        </div>
      )}

      {pk?.options?.length ? (
        <div className="space-y-1.5">
          <Label htmlFor="opt">{pk.optionLabel ?? "Option"}</Label>
          <NativeSelect id="opt" value={option} onChange={(e) => setOption(e.target.value)}>
            {pk.options.map((o) => {
              const sold = !free(pk, o.name, date);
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
      {clash.length > 0 && (
        <p className="text-destructive text-sm">
          Already sold{date ? " that day" : ""}: {clash.map((f) => f.name).join(", ")}.
        </p>
      )}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Contacts</legend>
        {!sponsor ? (
          <p className="text-muted-foreground text-sm">Choose a sponsor to see their contacts.</p>
        ) : contacts.length === 0 && !adding ? (
          <p className="text-muted-foreground text-sm">No contacts at {sponsor} yet.</p>
        ) : contacts.length > 0 ? (
          <div className="grid gap-1 rounded-md border p-2">
            {contacts.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={chosen.includes(p.id)} onChange={(e) => setContactIds(e.target.checked ? [...chosen, p.id] : chosen.filter((x) => x !== p.id))} />
                {p.name} <span className="text-muted-foreground text-xs">{p.email}</span>
              </label>
            ))}
          </div>
        ) : null}
        {sponsor && !adding && (
          <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
            <PlusIcon /> Add a contact at {sponsor}
          </Button>
        )}
        {adding && (
          <div className="bg-sand/50 space-y-2 rounded-md border p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <Input aria-label="Contact name" placeholder="Name" value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} />
              <Input aria-label="Contact title" placeholder="Title" value={nc.title} onChange={(e) => setNc({ ...nc, title: e.target.value })} />
              <Input aria-label="Contact email" type="email" placeholder="Email" className="sm:col-span-2" value={nc.email} onChange={(e) => setNc({ ...nc, email: e.target.value })} />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                disabled={!nc.name.trim() || !nc.email.includes("@")}
                onClick={() => {
                  const r = store.addParticipant({ name: nc.name.trim(), title: nc.title.trim(), email: nc.email.trim(), company: sponsor, role: "sponsor_contact" });
                  if ("error" in r) return setError(r.error);
                  setContactIds([...chosen, r.participant.id]);
                  setNc({ name: "", title: "", email: "" });
                  setAdding(false);
                  setError("");
                }}
              >
                Save contact
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </fieldset>

      <div className="space-y-1.5">
        <Label htmlFor="extra">Anything specific to this sponsor (optional)</Label>
        <Textarea id="extra" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="For example: two extra screens in their contract." />
      </div>
      {existing ? (
        <p className="text-muted-foreground text-xs">
          {existing.sponsor} {existing.requiresPop ? "requires" : "doesn't require"} proof of performance, and keeps its DDN liaison. This package follows both.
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
        <Button type="submit" disabled={!sponsor || chosen.length === 0 || clash.length > 0}>
          Add sponsorship
        </Button>
      </DialogFooter>
    </form>
  );
}
