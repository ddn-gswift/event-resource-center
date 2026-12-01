"use client";

import * as React from "react";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { SessionDialog, type Draft } from "@/components/session-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, formatTime, isSuperAdmin } from "@/lib/rules";
import type { ScheduleBlock, Session } from "@/lib/types";

/** One line on the agenda: a time block (show hours), a sponsor's package running in it, or a speaker session. */
type Row =
  | { kind: "block"; start: string; end: string; label: string; where: string; activityIds: string[]; block: ScheduleBlock }
  | { kind: "package"; start: string; end: string; label: string; sponsor: string; where: string }
  | { kind: "session"; start: string; end: string; session: Session; where: string };

const ORDER = { block: 0, package: 1, session: 2 } as const;

function Agenda() {
  const store = useStore();
  const { state } = store;
  const ev = state.events[0];
  const [editing, setEditing] = React.useState<Session | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [block, setBlock] = React.useState<{ ids: string[]; b?: ScheduleBlock } | null>(null);
  const superAdmin = isSuperAdmin(store.me);

  const venueOf = (activityId: string) => {
    const a = state.activities.find((x) => x.id === activityId);
    return a?.venue || a?.name || "Other";
  };

  // day -> venue -> rows
  const days = new Map<string, Map<string, Row[]>>();
  const push = (date: string, venue: string, row: Row) => {
    if (!days.has(date)) days.set(date, new Map());
    const v = days.get(date)!;
    v.set(venue, [...(v.get(venue) ?? []), row]);
  };

  for (const s of state.sessions) {
    const a = state.activities.find((x) => x.id === s.activityId);
    push(s.date, venueOf(s.activityId), { kind: "session", start: s.start, end: s.end, session: s, where: a?.name ?? "" });
  }
  for (const a of state.activities) {
    for (const b of a.schedule ?? []) {
      const venue = venueOf(a.id);
      const rows = days.get(b.date)?.get(venue) ?? [];
      // A block shared by several locations (exhibit hall hours) shows once.
      const same = rows.find((r) => r.kind === "block" && r.start === b.start && r.end === b.end && r.label === b.label);
      if (same && same.kind === "block") same.activityIds.push(a.id);
      else push(b.date, venue, { kind: "block", start: b.start, end: b.end, label: b.label, where: b.place ?? "", activityIds: [a.id], block: b });
      if (b.noSponsors) continue;
      // Each sponsor package at this location runs for the length of the block.
      for (const sh of state.sponsorships.filter((x) => x.activityId === a.id)) {
        const pk = state.packages.find((p) => p.id === sh.packageId);
        push(b.date, venue, { kind: "package", start: b.start, end: b.end, label: pk?.name ?? a.name, sponsor: sh.sponsor, where: a.name });
      }
    }
  }
  const sortedDays = [...days.keys()].sort();
  const firstStart = (rows: Row[]) => rows.reduce((m, r) => (r.start < m ? r.start : m), "99:99");

  const blank: Draft = React.useMemo(
    () => ({ title: "", activityId: "a_theater", date: ev.startDate, start: "10:00", end: "10:20", place: "", speakerIds: [] }),
    [ev.startDate]
  );
  const editInitial = React.useMemo<Draft>(
    () =>
      editing
        ? { title: editing.title, activityId: editing.activityId, date: editing.date, start: editing.start, end: editing.end, place: editing.place, speakerIds: editing.speakerIds, requiresPop: editing.requiresPop }
        : blank,
    [editing, blank]
  );

  return (
    <>
      <PageHeader
        title="Agenda"
        description={`Each day by venue, in time order. Times are ${ev.timezoneLabel}.`}
        actions={
          <>
            {superAdmin && (
              <Button variant="outline" onClick={() => setBlock({ ids: [] })}>
                <PlusIcon /> Add time block
              </Button>
            )}
            <Button onClick={() => setAdding(true)}>
              <PlusIcon /> Add session
            </Button>
          </>
        }
      />

      <div className="space-y-10">
        {sortedDays.map((day) => {
          const venues = [...days.get(day)!.entries()].sort((a, b) => firstStart(a[1]).localeCompare(firstStart(b[1])));
          return (
            <section key={day} className="space-y-4">
              <h2 className="text-xl font-semibold">{formatDate(day, { weekday: "long", month: "long", day: "numeric" })}</h2>
              {venues.map(([venue, rows]) => (
                <Card key={venue} className="gap-0 py-0">
                  <div className="border-b px-5 py-3">
                    <p className="font-semibold">{venue}</p>
                  </div>
                  <ol className="divide-y">
                    {rows
                      .sort((a, b) => a.start.localeCompare(b.start) || ORDER[a.kind] - ORDER[b.kind])
                      .map((r, i) => (
                        <AgendaRow
                          key={i}
                          r={r}
                          onEditSession={setEditing}
                          onEditBlock={superAdmin && r.kind === "block" ? () => setBlock({ ids: r.activityIds, b: r.block }) : undefined}
                        />
                      ))}
                  </ol>
                </Card>
              ))}
            </section>
          );
        })}
      </div>

      <SessionDialog
        title="Edit session"
        open={!!editing}
        onOpenChange={(v) => !v && setEditing(null)}
        initial={editInitial}
        sessionId={editing?.id}
        onSave={(d) => editing && store.updateSession(editing.id, d)}
      />
      {block && <BlockDialog key={JSON.stringify(block)} ids={block.ids} initial={block.b} onClose={() => setBlock(null)} />}
      <SessionDialog title="Add session" open={adding} onOpenChange={setAdding} initial={blank} onSave={(d) => store.addSession(d)} />
    </>
  );
}

/** Time · what · who · where. Same columns for every kind of row. */
function AgendaRow({ r, onEditSession, onEditBlock }: { r: Row; onEditSession: (s: Session) => void; onEditBlock?: () => void }) {
  const { state } = useStore();
  const time = (
    <span className="tabular-nums">
      {formatTime(r.start)} to {formatTime(r.end)}
    </span>
  );
  const grid = "grid items-center gap-x-4 gap-y-0.5 px-5 py-2.5 text-sm sm:grid-cols-[9rem_minmax(0,1.6fr)_minmax(0,1fr)_9rem_3.5rem]";

  if (r.kind === "block") {
    return (
      <li className={`${grid} bg-muted/40`}>
        <span className="text-muted-foreground">{time}</span>
        <span className="font-medium">{r.label}</span>
        <span className="text-muted-foreground">{r.where}</span>
        <span />
        <span className="text-right">
          {onEditBlock && (
            <Button variant="ghost" size="sm" className="h-7 px-2" onClick={onEditBlock}>
              Edit
            </Button>
          )}
        </span>
      </li>
    );
  }
  if (r.kind === "package") {
    // Sits under its time block: same time, so no time shown, sponsor first.
    return (
      <li className={grid}>
        <span />
        <span className="border-l-2 pl-3">
          <Link className="hover:underline" href={`/admin/sponsor/?s=${encodeURIComponent(r.sponsor)}`}>
            {r.sponsor}
          </Link>
        </span>
        <span className="text-muted-foreground">{r.label}</span>
        <span className="text-muted-foreground">{r.where !== r.label && !r.label.startsWith(r.where) ? r.where : ""}</span>
        <span />
      </li>
    );
  }
  const s = r.session;
  return (
    <li className={grid}>
      <span>{time}</span>
      <span className="font-medium">{s.title}</span>
      <span>
        {s.speakerIds.map((id, i) => {
          const p = state.participants.find((x) => x.id === id);
          return (
            <React.Fragment key={id}>
              {i > 0 && ", "}
              <Link className="hover:underline" href={`/admin/speaker/?id=${id}`}>
                {p?.name}
              </Link>
            </React.Fragment>
          );
        })}
      </span>
      <span className="text-muted-foreground">{r.where}</span>
      <span className="text-right">
        <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => onEditSession(s)}>
          Edit
        </Button>
      </span>
    </li>
  );
}

/** Super admin: change a time block's label, time or location, or add one. */
function BlockDialog({ ids, initial, onClose }: { ids: string[]; initial?: ScheduleBlock; onClose: () => void }) {
  const { state, saveBlock, deleteBlock } = useStore();
  const ev = state.events[0];
  const [b, setB] = React.useState<ScheduleBlock>(initial ?? { date: ev.startDate, start: "09:00", end: "10:00", label: "" });
  const [activityIds, setActivityIds] = React.useState<string[]>(ids);
  const [sponsors, setSponsors] = React.useState(!initial?.noSponsors);
  const set = <K extends keyof ScheduleBlock>(k: K, v: ScheduleBlock[K]) => setB((x) => ({ ...x, [k]: v }));
  const defaultPlace = state.activities.find((a) => a.id === activityIds[0])?.place;
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial ? "Edit time block" : "Add time block"}</DialogTitle>
          <DialogDescription>Show hours, receptions, workshops. Speaker sessions are edited on their own row.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            saveBlock(activityIds, { ...b, label: b.label.trim(), place: b.place?.trim() || undefined, noSponsors: !sponsors || undefined }, initial);
            onClose();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="b-label">Name</Label>
            <Input id="b-label" required value={b.label} onChange={(e) => set("label", e.target.value)} placeholder="For example: Customer Workshop and CAB" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="b-date">Date</Label>
              <Input id="b-date" type="date" required value={b.date} onChange={(e) => set("date", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-start">Start</Label>
              <Input id="b-start" type="time" required value={b.start} onChange={(e) => set("start", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="b-end">End</Label>
              <Input id="b-end" type="time" required value={b.end} onChange={(e) => set("end", e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="b-place">Location</Label>
            <Input id="b-place" value={b.place ?? ""} onChange={(e) => set("place", e.target.value)} placeholder={defaultPlace ?? "Location"} />
          </div>
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Locations</legend>
            <div className="grid grid-cols-2 gap-1 rounded-md border p-2">
              {state.activities.map((a) => (
                <label key={a.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={activityIds.includes(a.id)} onChange={(e) => setActivityIds(e.target.checked ? [...activityIds, a.id] : activityIds.filter((x) => x !== a.id))} />
                  {a.name}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={sponsors} onChange={(e) => setSponsors(e.target.checked)} />
            List the sponsors for these areas on this block
          </label>
          <DialogFooter className="sm:justify-between">
            {initial ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={() => {
                  if (confirm(`Remove "${initial.label}" from the agenda?`)) {
                    deleteBlock(ids, initial);
                    onClose();
                  }
                }}
              >
                Remove
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={activityIds.length === 0 || !b.label.trim()}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function AgendaPage() {
  return (
    <RequireRole role="admin">
      <Agenda />
    </RequireRole>
  );
}
