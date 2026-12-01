"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { deliverablesFor, ownerLabel, personName, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { ADMIN_TYPE_LABEL, AddPerson, CopyLink, GROUP_LABEL, ROLE_LABEL } from "@/components/add-person";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { addDays, canEditPackage, daysBetween, formatDateTime, isOverdue, isSuperAdmin, KIT_SLOTS, nextMove } from "@/lib/rules";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEADLINE_LABEL, PackageEditor } from "@/components/package-editor";
import { Included } from "@/components/included";
import type { DeadlineKey, PackageTemplate, Role } from "@/lib/types";

function Directory() {
  const store = useStore();
  const { state, canSwitch, switchTo } = store;
  const router = useRouter();
  const [adding, setAdding] = React.useState(false);
  const [linkFor, setLinkFor] = React.useState<{ name: string; token: string } | null>(null);
  const order: Role[] = ["admin", "speaker", "sponsor_contact"];
  const people = [...state.participants].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role) || a.company.localeCompare(b.company) || a.name.localeCompare(b.name));

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Button onClick={() => setAdding(true)}>
          <PlusIcon /> Add person
        </Button>
      </div>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Name</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Open items</TableHead>
              <TableHead className="pr-4" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((p) => {
              const items = p.role === "admin" ? [] : deliverablesFor(state, p);
              const open = items.filter((d) => nextMove(d) === "participant").length;
              const overdue = items.filter((d) => isOverdue(d)).length;
              return (
                <TableRow key={p.id}>
                  <TableCell className="pl-4">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-muted-foreground text-xs">{p.title}</div>
                  </TableCell>
                  <TableCell>{p.company}</TableCell>
                  <TableCell>
                    {ROLE_LABEL[p.role]}
                    {p.group && <span className="text-muted-foreground block text-xs">{GROUP_LABEL[p.group]}</span>}
                    {p.role === "admin" && <span className="text-muted-foreground block text-xs">{ADMIN_TYPE_LABEL[p.adminType ?? "all"]}</span>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.email}</TableCell>
                  <TableCell>
                    {p.role === "admin" ? (
                      <span className="text-muted-foreground">-</span>
                    ) : (
                      <>
                        {open}
                        {overdue > 0 && <span className="text-destructive ml-1 text-xs">({overdue} overdue)</span>}
                      </>
                    )}
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setLinkFor({ name: p.name, token: store.createLink(p.id) })}>
                        Sign-in link
                      </Button>
                      {canSwitch ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            switchTo(p.id);
                            router.push(p.role === "admin" ? "/admin/" : "/portal/");
                          }}
                        >
                          View as
                        </Button>
                      ) : (
                        p.role !== "admin" && (
                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`/portal/?as=${p.id}`}>Preview</Link>
                          </Button>
                        )
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
      <AddPerson open={adding} onOpenChange={setAdding} />
      <Dialog open={!!linkFor} onOpenChange={(v) => !v && setLinkFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign-in link for {linkFor?.name}</DialogTitle>
            <DialogDescription>A fresh link, as the sign-in email would carry. In the live version this sends by email instead.</DialogDescription>
          </DialogHeader>
          {linkFor && <CopyLink token={linkFor.token} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function ActivityLog() {
  const { state } = useStore();
  const entries = [...state.log].reverse();
  return (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">When</TableHead>
            <TableHead>Who</TableHead>
            <TableHead>What</TableHead>
            <TableHead className="pr-4">Item</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((l) => {
            const d = l.deliverableId ? state.deliverables.find((x) => x.id === l.deliverableId) : undefined;
            const o = d ? ownerLabel(state, d) : null;
            return (
              <TableRow key={l.id}>
                <TableCell className="text-muted-foreground pl-4 align-top">{formatDateTime(l.at)}</TableCell>
                <TableCell className="align-top">{personName(state, l.by)}</TableCell>
                <TableCell className="max-w-md align-top whitespace-normal">
                  {l.action}
                  {l.detail && <div className="text-muted-foreground text-xs break-all">{l.detail}</div>}
                </TableCell>
                <TableCell className="pr-4 align-top">
                  {d && o && (
                    <Link className="hover:underline" href={`/item/?id=${d.id}`}>
                      {d.label}
                      <span className="text-muted-foreground block text-xs">{o.who}</span>
                    </Link>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}

function Packages() {
  const { state, me } = useStore();
  const ev = state.events[0];
  const [editing, setEditing] = React.useState<{ kind: PackageTemplate["kind"]; pk?: PackageTemplate } | null>(null);
  const adminType = me?.adminType ?? "all";
  const kinds: { kind: PackageTemplate["kind"]; title: string; who: string }[] = [
    { kind: "sponsor", title: "Sponsor packages", who: "sponsor admins" },
    { kind: "speaker", title: "Speaker packages", who: "speaker admins" },
  ];
  return (
    <div className="space-y-8">
      <p className="text-muted-foreground text-sm">
        You&apos;re a{adminType === "all" ? "n admin for sponsors and speakers" : adminType === "sponsors" ? " sponsor admin" : " speaker admin"}, so you can edit{" "}
        {adminType === "all" ? "both kinds of package" : adminType === "sponsors" ? "sponsor packages" : "speaker packages"}.
      </p>
      {kinds.map(({ kind, title, who }) => {
        const editable = canEditPackage(me, kind);
        return (
          <section key={kind}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-semibold">
                {title}
                {!editable && <span className="text-muted-foreground ml-2 text-xs font-normal">Read only. Edited by {who}.</span>}
              </h2>
              {editable && (
                <Button variant="outline" size="sm" onClick={() => setEditing({ kind })}>
                  <PlusIcon /> New {kind} package
                </Button>
              )}
            </div>
            <div className="space-y-4">
              {state.packages
                .filter((pk) => pk.kind === kind)
                .map((pk) => {
                  const users = kind === "sponsor" ? state.sponsorships.filter((s) => s.packageId === pk.id).length : state.sessions.filter((s) => s.activityId === pk.activityId).length;
                  return (
                    <Card key={pk.id} className="gap-3 px-6">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold">{pk.name}</p>
                          <p className="text-muted-foreground text-sm">
                            {state.activities.find((a) => a.id === pk.activityId)?.name} · used by {users} {kind === "sponsor" ? "sponsor" : "session"}
                            {users === 1 ? "" : "s"}
                          </p>
                        </div>
                        {editable && (
                          <Button variant="ghost" size="sm" onClick={() => setEditing({ kind, pk })}>
                            Edit
                          </Button>
                        )}
                      </div>
                      <Included items={pk.particulars} />
                      <p className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">Tasks</p>
                      <ul className="text-sm">
                        {pk.deliverables.map((d) => (
                          <li key={d.label} className="flex justify-between gap-2 border-t py-1.5">
                            <span>
                              {d.label}
                              {d.slots && <span className="text-muted-foreground text-xs"> ({d.slots.map((sl) => KIT_SLOTS[sl].label.toLowerCase()).join(", ")})</span>}
                            </span>
                            <span className="text-muted-foreground text-right text-xs whitespace-nowrap">
                              {d.deadline === "pop_delivery" ? `${ev.defaultDeadlines.pop_delivery} days after show` : `${ev.defaultDeadlines[d.deadline]} days before show`}
                              {kind === "speaker" && <span className="block">{d.per === "session" ? "per session" : d.externalOnly ? "per speaker, outside DDN only" : "per speaker"}</span>}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  );
                })}
            </div>
          </section>
        );
      })}
      {editing && <PackageEditor key={editing.pk?.id ?? editing.kind} open onOpenChange={(v) => !v && setEditing(null)} initial={editing.pk} kind={editing.kind} />}
    </div>
  );
}

type LocationRow = { id?: string; name: string; place: string; venue: string; usedBy: string; where: "Booth" | "Off floor" };

/**
 * Event setup, in the order you'd set it up: the event, its locations, then default due dates.
 * One Save. Super admins edit; everyone else reads.
 */
function EventSetup() {
  const { state, me, updateEvent, updateActivity, addActivity, setDefaultDeadline } = useStore();
  const ev = state.events[0];
  const can = isSuperAdmin(me);
  const keys = Object.keys(DEADLINE_LABEL) as DeadlineKey[];
  const dateFor = (k: DeadlineKey) => (k === "pop_delivery" ? addDays(ev.endDate, ev.defaultDeadlines[k]) : addDays(ev.startDate, -ev.defaultDeadlines[k]));

  const [f, setF] = React.useState({ name: ev.name, venue: ev.venue, startDate: ev.startDate, endDate: ev.endDate, timezoneLabel: ev.timezoneLabel });
  const [rows, setRows] = React.useState<LocationRow[]>(state.activities.map((a) => ({ id: a.id, name: a.name, place: a.place, venue: a.venue ?? "", usedBy: a.usedBy, where: a.where })));
  const [dates, setDates] = React.useState(Object.fromEntries(keys.map((k) => [k, dateFor(k)])) as Record<DeadlineKey, string>);
  const [saved, setSaved] = React.useState(false);

  const daysText = (k: DeadlineKey) => {
    const d = k === "pop_delivery" ? daysBetween(f.endDate, dates[k]) : daysBetween(dates[k], f.startDate);
    return k === "pop_delivery" ? `${d} days after the show` : `${d} days before the show`;
  };

  const save = () => {
    updateEvent(f);
    for (const r of rows) {
      const a = state.activities.find((x) => x.id === r.id);
      if (a && (a.place !== r.place || a.name !== r.name || (a.venue ?? "") !== r.venue)) updateActivity(a.id, { name: r.name, place: r.place, venue: r.venue.trim() || undefined });
      if (!r.id && r.name.trim() && r.place.trim()) addActivity({ name: r.name.trim(), place: r.place.trim(), venue: r.venue.trim() || undefined, usedBy: r.usedBy, where: r.where });
    }
    for (const k of keys) if (dates[k] !== dateFor(k)) setDefaultDeadline(k, dates[k]);
    setRows((rs) => rs.filter((r) => r.id || (r.name.trim() && r.place.trim())));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {!can && <p className="text-muted-foreground text-sm">Only super admins can change the event setup.</p>}
      <fieldset disabled={!can} className="space-y-4">
        <Card className="gap-4 px-6">
          <p className="font-semibold">1. The event</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ev-name">Name</Label>
              <Input id="ev-name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-venue">Venue</Label>
              <Input id="ev-venue" required value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ev-start">First day</Label>
              <Input id="ev-start" type="date" required value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-end">Last day</Label>
              <Input id="ev-end" type="date" required value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-tz">Time zone</Label>
              <Input id="ev-tz" required value={f.timezoneLabel} onChange={(e) => setF({ ...f, timezoneLabel: e.target.value })} />
            </div>
          </div>
          <p className="text-muted-foreground text-xs">Changing the show dates doesn&apos;t move sessions. Move those on the Agenda.</p>
        </Card>

        <Card className="gap-3 px-6">
          <p className="font-semibold">2. Locations</p>
          <p className="text-muted-foreground text-sm">The venue groups locations on the Agenda, like everything in DDN Booth 4211 or at Convergence.</p>
          <div className="text-muted-foreground hidden gap-2 text-xs sm:grid sm:grid-cols-[11rem_1fr_11rem_9rem]">
            <span>Name</span>
            <span>Where</span>
            <span>Venue</span>
            <span>Used by</span>
          </div>
          <datalist id="venues">
            {[...new Set(rows.map((r) => r.venue).filter(Boolean))].map((v) => (
              <option key={v} value={v} />
            ))}
          </datalist>
          {rows.map((r, i) => (
            <div key={r.id ?? `new${i}`} className="grid gap-2 sm:grid-cols-[11rem_1fr_11rem_9rem]">
              <Input aria-label="Location name" value={r.name} placeholder="Name" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
              <Input aria-label="Where" value={r.place} placeholder="Where, like Booth 4211, back wall" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, place: e.target.value } : x)))} />
              <Input aria-label="Venue" list="venues" value={r.venue} placeholder="Venue" onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, venue: e.target.value } : x)))} />
              <NativeSelect aria-label="Used by" value={r.usedBy} disabled={!!r.id} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, usedBy: e.target.value } : x)))}>
                <option value="Speakers">Speakers</option>
                <option value="Sponsors">Sponsors</option>
                <option value="Speakers, sponsors">Both</option>
              </NativeSelect>
            </div>
          ))}
          <div>
            <Button type="button" variant="outline" size="sm" onClick={() => setRows([...rows, { name: "", place: "", venue: "DDN Booth 4211", usedBy: "Sponsors", where: "Booth" }])}>
              <PlusIcon /> Add location
            </Button>
          </div>
        </Card>

        <Card className="gap-3 px-6">
          <div>
            <p className="font-semibold">3. Default due dates</p>
            <p className="text-muted-foreground text-sm">Pick a date for each. Tasks move with it unless someone set their date by hand.</p>
          </div>
          <ul className="text-sm">
            {keys.map((k) => {
              const count = state.deliverables.filter((d) => d.deadline === k && !d.dueOverridden).length;
              return (
                <li key={k} className="grid items-center gap-2 border-t py-2 sm:grid-cols-[14rem_11rem_1fr]">
                  <span>{DEADLINE_LABEL[k]}</span>
                  <Input type="date" aria-label={`${DEADLINE_LABEL[k]} due date`} value={dates[k]} onChange={(e) => e.target.value && setDates({ ...dates, [k]: e.target.value })} />
                  <span className="text-muted-foreground">
                    {daysText(k)} · {count} task{count === 1 ? "" : "s"}
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      </fieldset>
      {can && (
        <div className="bg-background sticky bottom-0 border-t py-3">
          <Button type="submit">{saved ? "Saved" : "Save event setup"}</Button>
        </div>
      )}
    </form>
  );
}

function Settings() {
  return (
    <>
      <PageHeader title="Admin" description="Set up the event, the packages sponsors and speakers get, and who has access." />
      <Tabs defaultValue="event">
        <TabsList>
          <TabsTrigger value="event">Event setup</TabsTrigger>
          <TabsTrigger value="packages">Packages</TabsTrigger>
          <TabsTrigger value="directory">People</TabsTrigger>
          <TabsTrigger value="log">Activity log</TabsTrigger>
        </TabsList>
        <TabsContent value="event" className="pt-3">
          <EventSetup />
        </TabsContent>
        <TabsContent value="packages" className="pt-3">
          <Packages />
        </TabsContent>
        <TabsContent value="directory" className="pt-3">
          <Directory />
        </TabsContent>
        <TabsContent value="log" className="pt-3">
          <ActivityLog />
        </TabsContent>
      </Tabs>
    </>
  );
}

export default function SettingsPage() {
  return (
    <RequireRole role="admin">
      <Settings />
    </RequireRole>
  );
}
