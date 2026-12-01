"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";
import { activityOf, useStore } from "@/lib/store";
import { openSpaces } from "@/lib/generate";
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
  const sponsorActivities = state.experiences.filter((a) => a.usedBy === "Sponsors");
  const packages = state.packages.filter((p) => p.kind === "sponsor");

  const [choice, setChoice] = React.useState(sponsorName || "");
  const [newName, setNewName] = React.useState("");
  const sponsor = choice === NEW ? newName.trim() : choice;
  const existing = state.sponsorships.find((s) => s.sponsor === sponsor);

  const daysOf = (pk?: PackageTemplate) => (pk?.perDay ? (state.experiences.find((a) => a.id === pk.experienceId)?.schedule.map((b) => b.date) ?? []) : []);
  const avail = (pk: PackageTemplate, date?: string) => openSpaces(state, pk.id, pk.perDay ? date : undefined);
  const firstOpen = (pk: PackageTemplate) => {
    const days = daysOf(pk);
    for (const d of days.length ? days : [undefined]) {
      const a = avail(pk, d);
      if (a.open) return { date: d, spaceId: a.spaces[0]?.id, open: true };
    }
    return { date: days[0], spaceId: undefined, open: false };
  };

  const startPk = packages.find((p) => firstOpen(p).open) ?? packages[0];
  const [packageId, setPackageId] = React.useState(startPk?.id ?? "");
  const pk = packages.find((p) => p.id === packageId);
  const [date, setDate] = React.useState<string | undefined>(startPk ? firstOpen(startPk).date : undefined);
  const [spaceId, setSpaceId] = React.useState<string | undefined>(startPk ? firstOpen(startPk).spaceId : undefined);
  const [priority, setPriority] = React.useState(false);
  const act = state.experiences.find((a) => a.id === pk?.experienceId);
  const now = pk ? avail(pk, date) : { open: false, spaces: [] };
  const pickSpaces = pk?.takes === "pick" ? (act?.spaces ?? []).filter((x) => pk.spaceIds?.includes(x.id)) : [];
  const used = pk && act ? spaceUseFor(act.id) : new Map<string, number>();
  function spaceUseFor(experienceId: string) {
    const m = new Map<string, number>();
    for (const sh of state.sponsorships) {
      if (sh.experienceId !== experienceId || !sh.spaceId) continue;
      if (pk?.perDay && sh.date && date && sh.date !== date) continue;
      m.set(sh.spaceId, (m.get(sh.spaceId) ?? 0) + 1);
    }
    return m;
  }

  const contacts = state.participants.filter((p) => p.role === "sponsor_contact" && !!sponsor && p.company.toLowerCase() === sponsor.toLowerCase());
  const [contactIds, setContactIds] = React.useState<string[]>(() => state.sponsorships.find((x) => x.sponsor === sponsorName)?.contactIds ?? []);
  const chosen = contactIds.filter((id) => contacts.some((c) => c.id === id));
  const [adding, setAdding] = React.useState(false);
  const [nc, setNc] = React.useState({ name: "", title: "", email: "" });
  const [extra, setExtra] = React.useState("");
  const [pop, setPop] = React.useState(false);
  const [liaisonId, setLiaisonId] = React.useState<string | undefined>();
  const [error, setError] = React.useState("");

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const r = store.addSponsorship({ sponsor, packageId, contactIds: chosen, extra: extra.trim() || undefined, requiresPop: pop, spaceId, liaisonId, date, priority });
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
              setSpaceId(o.spaceId);
            }
            setError("");
          }}
        >
          {sponsorActivities.map((a) => (
            <optgroup key={a.id} label={`${a.name} (${activityOf(state, a)?.name ?? ""})`}>
              {packages
                .filter((p) => p.experienceId === a.id)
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
          <NativeSelect
            id="day"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setSpaceId(avail(pk, e.target.value).spaces[0]?.id);
            }}
          >
            {daysOf(pk).map((d) => {
              const open = avail(pk, d).open;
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

      {pickSpaces.length > 1 || (pickSpaces[0] && pickSpaces[0].count > 1) ? (
        <div className="space-y-1.5">
          <Label htmlFor="space">Space</Label>
          <NativeSelect id="space" value={spaceId} onChange={(e) => setSpaceId(e.target.value)}>
            {pickSpaces.map((x) => {
              const left = x.count - (used.get(x.id) ?? 0);
              return (
                <option key={x.id} value={x.id} disabled={left <= 0}>
                  {x.name}
                  {left <= 0 ? " (sold)" : x.count > 1 ? ` (${left} of ${x.count} left)` : ""}
                </option>
              );
            })}
          </NativeSelect>
        </div>
      ) : null}
      {pk && !now.open && <p className="text-destructive text-sm">Sold out{pk.perDay ? " that day" : ""}.</p>}
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={priority} onChange={(e) => setPriority(e.target.checked)} />
        <span>
          First pick
          <span className="text-muted-foreground block text-xs">They choose their placement first, like their partner table.</span>
        </span>
      </label>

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
        <Button type="submit" disabled={!sponsor || chosen.length === 0 || !now.open || (pk?.takes === "pick" && !spaceId)}>
          Add sponsorship
        </Button>
      </DialogFooter>
    </form>
  );
}
