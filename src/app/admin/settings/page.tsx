"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusIcon } from "lucide-react";
import { speakerLiaison, deliverablesFor, ownerLabel, personName, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { ADMIN_TYPE_LABEL, AddPerson, CopyLink, GROUP_LABEL, ROLE_LABEL } from "@/components/add-person";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { timeZoneOptions, tzAbbrev, canEditPackage, daysBetween, formatDate, formatDateTime, formatTime, isOverdue, isSuperAdmin, nextMove } from "@/lib/rules";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PackageEditor } from "@/components/package-editor";
import { ActivityEditor } from "@/components/activity-editor";
import { FixtureEditor } from "@/components/fixture-editor";
import { sponsorshipFixtures } from "@/lib/generate";
import { PackageOverview } from "@/components/included";
import type { Fixture, Participant, Activity, PackageTemplate, Role } from "@/lib/types";

function Directory() {
  const store = useStore();
  const { state, canSwitch, switchTo } = store;
  const router = useRouter();
  const [adding, setAdding] = React.useState(false);
  const [editing, setEditing] = React.useState<Participant | null>(null);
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
                <TableRow key={p.id} className="cursor-pointer" onClick={() => setEditing(p)}>
                  <TableCell className="pl-4">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-muted-foreground text-xs">{p.title}</div>
                    {p.role === "speaker" && <div className="text-muted-foreground text-xs">Liaison: {speakerLiaison(state, p)?.name ?? "none"}</div>}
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
                    <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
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
      {editing && <AddPerson key={editing.id} open editing={editing} onOpenChange={(v) => !v && setEditing(null)} />}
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


/** Packages by activity. Super admins edit. */
function Packages() {
  const { state, me } = useStore();
  const ev = state.events[0];
  const can = canEditPackage(me);
  const [editing, setEditing] = React.useState<{ kind: PackageTemplate["kind"]; pk?: PackageTemplate; activityId?: string } | null>(null);
  const acts = state.activities.filter((a) => a.usedBy !== "Other");
  return (
    <div className="space-y-8">
      {!can && <p className="text-muted-foreground text-sm">Only super admins can change packages for now.</p>}
      {acts.map((a) => {
        const kind: PackageTemplate["kind"] = a.usedBy === "Sponsors" ? "sponsor" : "speaker";
        const pks = state.packages.filter((p) => p.activityId === a.id);
        return (
          <section key={a.id} className="space-y-3">
            <div className="flex items-end justify-between gap-2 border-b pb-2">
              <div>
                <h2 className="text-xl font-semibold">{a.name}</h2>
                <p className="text-muted-foreground text-sm">
                  {a.venue} · {kind === "sponsor" ? "Sponsorships" : "Sessions"}
                </p>
              </div>
              {can && (kind === "sponsor" || pks.length === 0) && (
                <Button variant="outline" size="sm" onClick={() => setEditing({ kind, activityId: a.id })}>
                  <PlusIcon /> New package
                </Button>
              )}
            </div>
            {pks.length === 0 && <p className="text-muted-foreground text-sm">No packages yet.</p>}
            {pks.map((pk) => {
              const sold = state.sponsorships.filter((s) => s.packageId === pk.id);
              const users = kind === "sponsor" ? sold.length : state.sessions.filter((s) => s.activityId === a.id).length;
              const fx = (ids: string[]) => ids.map((id) => a.fixtures.find((f) => f.id === id)?.name).filter(Boolean).join(", ");
              return (
                <Card key={pk.id} className={cn("gap-3 px-6", can && "hover:bg-muted/30 cursor-pointer")} onClick={() => can && setEditing({ kind, pk })}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-semibold">{pk.name}</h3>
                      <p className="text-sm">
                        <span className="font-semibold">{kind === "sponsor" ? `Sold to ${users}${sold.length ? ":" : ""}` : `${users} session${users === 1 ? "" : "s"}`}</span>
                        {kind === "sponsor" && sold.length > 0 && ` ${sold.map((s) => `${s.sponsor} (${[s.option, s.date && formatDate(s.date, { weekday: "short" })].filter(Boolean).join(", ") || "event"})`).join(", ")}`}
                        {pk.perDay && <span className="text-muted-foreground"> · Sold by the day</span>}
                      </p>
                    </div>
                    {can && (
                      <Button variant="ghost" size="sm" onClick={() => setEditing({ kind, pk })}>
                        Edit
                      </Button>
                    )}
                  </div>
                  <PackageOverview particulars={pk.particulars} samples={pk.samples} />
                  {kind === "sponsor" && (
                    <p className="text-sm">
                      <span className="font-semibold">Fixtures: </span>
                      {[fx(pk.fixtureIds), ...(pk.options ?? []).map((o) => `${pk.optionLabel ?? "Option"} ${o.name}: ${fx(o.fixtureIds)}`)].filter(Boolean).join("; ")}
                    </p>
                  )}
                  <ul className="text-sm">
                    {pk.items.map((it) => (
                      <li key={it.key} className="grid gap-2 border-t py-1.5 sm:grid-cols-[minmax(0,1fr)_9rem_11rem]">
                        <span>
                          {it.label}
                          {it.pop && <span className="text-muted-foreground text-xs"> (if POP)</span>}
                        </span>
                        <span>{formatDate(it.dueDate, { month: "short", day: "numeric" })}</span>
                        <span className="text-muted-foreground text-xs">
                          {it.type === "pop_report" ? `${daysBetween(ev.endDate, it.dueDate)} days after the show` : `${daysBetween(it.dueDate, ev.startDate)} days before the show`}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              );
            })}
          </section>
        );
      })}
      {editing && <PackageEditor initial={editing.pk} kind={editing.kind} activityId={editing.activityId} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** Activities: where each one is, when it runs, and its fixtures. */
function Activities() {
  const { state, me } = useStore();
  const can = isSuperAdmin(me);
  const [editing, setEditing] = React.useState<{ a?: Activity } | null>(null);
  const venues = [...new Set(state.activities.map((a) => a.venue))];
  return (
    <div className="space-y-8">
      {can && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={() => setEditing({})}>
            <PlusIcon /> Add activity
          </Button>
        </div>
      )}
      {venues.map((v) => (
        <section key={v} className="space-y-3">
          <h2 className="border-b pb-2 text-xl font-semibold">{v}</h2>
          {state.activities
            .filter((a) => a.venue === v)
            .map((a) => (
              <Card key={a.id} className={cn("gap-1 px-6 py-4", can && "hover:bg-muted/30 cursor-pointer")} onClick={() => can && setEditing({ a })}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold">{a.name}</h3>
                    <p className="text-muted-foreground text-sm">{a.place}</p>
                  </div>
                  <span className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">{a.usedBy === "Other" ? "Agenda only" : a.usedBy === "Sponsors" ? "Sponsorships" : "Sessions"}</span>
                </div>
                <p className="text-sm">
                  <span className="font-semibold">Times: </span>
                  {a.schedule.map((b) => `${formatDate(b.date, { weekday: "short" })} ${formatTime(b.start)} to ${formatTime(b.end)}`).join(", ") || "None set"}
                </p>
                {a.usedBy === "Sponsors" && (
                  <p className="text-sm">
                    <span className="font-semibold">Fixtures: </span>
                    {a.fixtures.length ? a.fixtures.map((f) => f.name).join(", ") : "None yet"}
                  </p>
                )}
              </Card>
            ))}
        </section>
      ))}
      {editing && <ActivityEditor key={editing.a?.id ?? "new"} initial={editing.a} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** Fixtures by sponsor activity: what can be sold there, and how many. */
function Fixtures() {
  const { state, me } = useStore();
  const can = isSuperAdmin(me);
  const [editing, setEditing] = React.useState<{ f?: Fixture; activityId?: string } | null>(null);
  const acts = state.activities.filter((a) => a.usedBy === "Sponsors");
  const describe = (f: Fixture) =>
    f.kind === "build"
      ? `We build${f.needsContent ? ", needs messaging and graphics" : ""}`
      : `They supply ${f.supplies === "screen" ? "a screen setup" : f.supplies === "loop" ? "a video loop" : "print artwork"}`;
  // "1 of 1 sold", or for by-the-day packages, how many of the activity's days are taken.
  const sold = (a: Activity, f: Fixture) => {
    const uses = state.sponsorships.filter((sh) => sh.activityId === a.id && sponsorshipFixtures(state.packages.find((p) => p.id === sh.packageId), sh.option).includes(f.id));
    const byDay = state.packages.some((p) => p.perDay && p.activityId === a.id && [...p.fixtureIds, ...(p.options ?? []).flatMap((o) => o.fixtureIds)].includes(f.id));
    if (!byDay) return `${uses.length} of ${f.quantity} sold`;
    const days = a.schedule.map((b) => b.date);
    const taken = days.filter((d) => uses.filter((u) => u.date === d).length >= f.quantity).length;
    return `${taken} of ${days.length} days sold`;
  };
  return (
    <div className="space-y-8">
      {acts.map((a) => (
        <section key={a.id} className="space-y-3">
          <div className="flex items-end justify-between gap-2 border-b pb-2">
            <div>
              <h2 className="text-xl font-semibold">{a.name}</h2>
              <p className="text-muted-foreground text-sm">{a.venue}</p>
            </div>
            {can && (
              <Button variant="outline" size="sm" onClick={() => setEditing({ activityId: a.id })}>
                <PlusIcon /> Add fixture
              </Button>
            )}
          </div>
          {a.fixtures.length === 0 && <p className="text-muted-foreground text-sm">No fixtures yet.</p>}
          <div className="grid gap-3 md:grid-cols-2">
            {a.fixtures.map((f) => {
              const whole = a.fixtures.find((g) => g.id === f.partOf);
              const parts = a.fixtures.filter((g) => g.partOf === f.id);
              return (
                <Card key={f.id} className={cn("gap-1 px-5 py-4", can && "hover:bg-muted/30 cursor-pointer")} onClick={() => can && setEditing({ f, activityId: a.id })}>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold">{f.name}</h3>
                    <span className="text-muted-foreground text-xs whitespace-nowrap">
                      {sold(a, f)}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-sm">{describe(f)}</p>
                  {f.proofParts?.length ? (
                    <p className="text-sm">
                      <span className="font-semibold">Proofs: </span>
                      {f.proofParts.join(", ")}
                    </p>
                  ) : null}
                  {whole ? (
                    <p className="text-sm">
                      <span className="font-semibold">Part of: </span>
                      {whole.name}
                    </p>
                  ) : null}
                  {parts.length ? (
                    <p className="text-sm">
                      <span className="font-semibold">Made up of: </span>
                      {parts.map((g) => g.name).join(", ")}
                    </p>
                  ) : null}
                  {f.templates?.length ? (
                    <p className="text-sm">
                      <span className="font-semibold">Template: </span>
                      {f.templates[0].label}
                    </p>
                  ) : null}
                </Card>
              );
            })}
          </div>
        </section>
      ))}
      {editing && <FixtureEditor key={editing.f?.id ?? "new"} initial={editing.f} activityId={editing.activityId} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** The event itself. Super admins edit. */
function EventSetup() {
  const { state, me, updateEvent, setWrapped } = useStore();
  const ev = state.events[0];
  const can = isSuperAdmin(me);
  const [f, setF] = React.useState({ name: ev.name, venue: ev.venue, startDate: ev.startDate, endDate: ev.endDate, timeZone: ev.timeZone, imageDisclaimer: ev.imageDisclaimer ?? "" });
  const zones = React.useMemo(() => timeZoneOptions(), []);
  const [saved, setSaved] = React.useState(false);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        updateEvent({ ...f, imageDisclaimer: f.imageDisclaimer.trim() || undefined });
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      }}
    >
      {!can && <p className="text-muted-foreground text-sm">Only super admins can change the event.</p>}
      <fieldset disabled={!can} className="space-y-4">
        <Card className="gap-4 px-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ev-name">Name</Label>
              <Input id="ev-name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-venue">Main venue</Label>
              <Input id="ev-venue" required value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ev-start">First day</Label>
              <Input id="ev-start" type="date" required value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-end">Last day</Label>
              <Input id="ev-end" type="date" required value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ev-tz">Time zone</Label>
            <NativeSelect id="ev-tz" value={f.timeZone} onChange={(e) => setF({ ...f, timeZone: e.target.value })}>
              {zones.map((z) => (
                <option key={z.value} value={z.value}>
                  {z.label}
                </option>
              ))}
            </NativeSelect>
            <p className="text-muted-foreground text-xs">All times in the app are local to this zone. Shown as {tzAbbrev(f.timeZone, f.startDate)} during the show.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ev-disclaimer">Note under package images</Label>
            <Textarea id="ev-disclaimer" rows={2} value={f.imageDisclaimer} onChange={(e) => setF({ ...f, imageDisclaimer: e.target.value })} />
          </div>
          <p className="text-muted-foreground text-xs">Changing the show dates doesn&apos;t move activities, sessions or due dates.</p>
          <div>
            <Button type="submit">{saved ? "Saved" : "Save event"}</Button>
          </div>
        </Card>
        <Card className="gap-2 px-6">
          <h2 className="text-lg font-semibold">Wrap</h2>
          <p className="text-muted-foreground text-sm">Marking the event wrapped opens proof of performance for sponsors and speakers. Admins can upload POP at any time.</p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!ev.wrapped} onChange={(e) => setWrapped(e.target.checked)} />
            Event wrapped
          </label>
        </Card>
      </fieldset>
    </form>
  );
}

function Settings() {
  return (
    <>
      <PageHeader title="Setup" />
      <Tabs defaultValue="event">
        <TabsList>
          <TabsTrigger value="event">Event</TabsTrigger>
          <TabsTrigger value="activities">Activities</TabsTrigger>
          <TabsTrigger value="fixtures">Fixtures</TabsTrigger>
          <TabsTrigger value="packages">Packages</TabsTrigger>
          <TabsTrigger value="directory">People</TabsTrigger>
          <TabsTrigger value="log">Activity log</TabsTrigger>
        </TabsList>
        <TabsContent value="event" className="pt-3">
          <EventSetup />
        </TabsContent>
        <TabsContent value="activities" className="pt-3">
          <Activities />
        </TabsContent>
        <TabsContent value="fixtures" className="pt-3">
          <Fixtures />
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
