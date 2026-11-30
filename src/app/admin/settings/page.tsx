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
import { addDays, canEditPackage, formatDate, formatDateTime, isOverdue, isPopUnlocked, isSuperAdmin, KIT_SLOTS, nextMove } from "@/lib/rules";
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
                            {state.activities.find((a) => a.id === pk.activityId)?.name} · used by {users} {kind === "sponsor" ? "sponsorship" : "session"}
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

/** Super admins edit the event and each activity's location. Everyone else reads them. */
function EventDetails() {
  const { state, me, updateEvent, updateActivity } = useStore();
  const ev = state.events[0];
  const can = isSuperAdmin(me);
  const [f, setF] = React.useState({ name: ev.name, venue: ev.venue, startDate: ev.startDate, endDate: ev.endDate, timezoneLabel: ev.timezoneLabel });
  const [places, setPlaces] = React.useState(Object.fromEntries(state.activities.map((a) => [a.id, a.place])));
  const [saved, setSaved] = React.useState(false);
  if (!can) {
    return (
      <Card className="gap-3 px-6 md:col-span-2">
        <p className="font-semibold">{ev.name}</p>
        <p className="text-muted-foreground text-sm">
          {ev.venue} · {formatDate(ev.startDate)} to {formatDate(ev.endDate)} · {ev.timezoneLabel} time
        </p>
        <ul className="text-sm">
          {state.activities.map((a) => (
            <li key={a.id} className="flex justify-between gap-4 border-t py-1.5">
              <span>{a.name}</span>
              <span className="text-muted-foreground">{a.place}</span>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground text-xs">Only super admins can change event details.</p>
      </Card>
    );
  }
  return (
    <Card className="gap-4 px-6 md:col-span-2">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          updateEvent(f);
          for (const a of state.activities) if (places[a.id] !== a.place) updateActivity(a.id, { place: places[a.id] });
          setSaved(true);
          setTimeout(() => setSaved(false), 2000);
        }}
      >
        <p className="font-semibold">Event details</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ev-name">Event name</Label>
            <Input id="ev-name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ev-venue">Venue</Label>
            <Input id="ev-venue" required value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-2 sm:col-span-2">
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
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Locations</p>
          {state.activities.map((a) => (
            <div key={a.id} className="grid items-center gap-2 sm:grid-cols-[12rem_1fr]">
              <Label htmlFor={`pl-${a.id}`} className="text-muted-foreground font-normal">
                {a.name}
              </Label>
              <Input id={`pl-${a.id}`} value={places[a.id]} onChange={(e) => setPlaces({ ...places, [a.id]: e.target.value })} />
            </div>
          ))}
        </div>
        <p className="text-muted-foreground text-xs">Changing the show dates doesn&apos;t move existing sessions or due dates. Edit those on the Agenda and on each task.</p>
        <Button type="submit">{saved ? "Saved" : "Save event details"}</Button>
      </form>
      <AddLocation />
    </Card>
  );
}

function AddLocation() {
  const { addActivity } = useStore();
  const [f, setF] = React.useState({ name: "", place: "", usedBy: "Speakers", where: "Booth" as "Booth" | "Off floor" });
  return (
    <form
      className="space-y-2 border-t pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        addActivity({ name: f.name.trim(), place: f.place.trim(), usedBy: f.usedBy, where: f.where });
        setF({ ...f, name: "", place: "" });
      }}
    >
      <p className="text-sm font-medium">Add a location</p>
      <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr_10rem_9rem_auto]">
        <Input aria-label="Name" required placeholder="Name, like Customer Lounge" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input aria-label="Where" required placeholder="Where, like Booth 4211, back wall" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} />
        <NativeSelect aria-label="Used by" value={f.usedBy} onChange={(e) => setF({ ...f, usedBy: e.target.value })}>
          <option value="Speakers">Speakers</option>
          <option value="Sponsors">Sponsors</option>
          <option value="Speakers, sponsors">Both</option>
        </NativeSelect>
        <NativeSelect aria-label="On or off floor" value={f.where} onChange={(e) => setF({ ...f, where: e.target.value as "Booth" | "Off floor" })}>
          <option value="Booth">Booth</option>
          <option value="Off floor">Off floor</option>
        </NativeSelect>
        <Button type="submit" variant="outline">
          Add
        </Button>
      </div>
    </form>
  );
}

/** Pick the date each kind of task is due. Days before the show are worked out. Tasks nobody moved by hand follow. */
function DefaultDueDates() {
  const { state, me, setDefaultDeadline } = useStore();
  const ev = state.events[0];
  const can = isSuperAdmin(me);
  const keys = Object.keys(DEADLINE_LABEL) as DeadlineKey[];
  const dateFor = (k: DeadlineKey) => (k === "pop_delivery" ? addDays(ev.endDate, ev.defaultDeadlines[k]) : addDays(ev.startDate, -ev.defaultDeadlines[k]));
  return (
    <Card className="gap-3 px-6 md:col-span-2">
      <div>
        <p className="font-semibold">Default due dates</p>
        <p className="text-muted-foreground text-sm">
          {can ? "Pick a date for each. Tasks on that default move with it, unless someone set their date by hand." : "Only super admins can change these."}
        </p>
      </div>
      <ul className="text-sm">
        {keys.map((k) => {
          const count = state.deliverables.filter((d) => d.deadline === k && !d.dueOverridden).length;
          const days = ev.defaultDeadlines[k];
          return (
            <li key={k} className="grid items-center gap-2 border-t py-2 sm:grid-cols-[12rem_11rem_1fr]">
              <span>{DEADLINE_LABEL[k]}</span>
              {can ? (
                <Input type="date" aria-label={`${DEADLINE_LABEL[k]} due date`} value={dateFor(k)} onChange={(e) => e.target.value && setDefaultDeadline(k, e.target.value)} />
              ) : (
                <span>{formatDate(dateFor(k))}</span>
              )}
              <span className="text-muted-foreground">
                {k === "pop_delivery" ? `${days} days after the show` : `${days} days before the show`} · {count} task{count === 1 ? "" : "s"}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function EventSettings() {
  const { state, setWrapped } = useStore();
  const ev = state.events[0];
  const popOpen = isPopUnlocked(ev);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <EventDetails />
      <Card className="gap-3 px-6">
        <p className="font-semibold">Proof of performance</p>
        <p className="text-muted-foreground text-sm">
          {popOpen
            ? "Open. Admins can post POP files on each sponsor's page and send them."
            : `Locked until the show ends on ${formatDate(ev.endDate)}. Mark the event wrapped to open it sooner.`}
        </p>
        <div>
          <Button variant={ev.wrapped ? "outline" : "default"} onClick={() => setWrapped(!ev.wrapped)}>
            {ev.wrapped ? "Undo: mark event not wrapped" : "Mark event wrapped"}
          </Button>
        </div>
      </Card>
      <DefaultDueDates />
    </div>
  );
}

function Settings() {
  return (
    <>
      <PageHeader title="Admin" description="The event, everyone with access, the packages sponsors and speakers are built from, and the full activity log." />
      <Tabs defaultValue="event">
        <TabsList>
          <TabsTrigger value="event">Event</TabsTrigger>
          <TabsTrigger value="directory">Directory</TabsTrigger>
          <TabsTrigger value="packages">Packages</TabsTrigger>
          <TabsTrigger value="log">Activity log</TabsTrigger>
        </TabsList>
        <TabsContent value="event" className="pt-3">
          <EventSettings />
        </TabsContent>
        <TabsContent value="directory" className="pt-3">
          <Directory />
        </TabsContent>
        <TabsContent value="log" className="pt-3">
          <ActivityLog />
        </TabsContent>
        <TabsContent value="packages" className="pt-3">
          <Packages />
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
