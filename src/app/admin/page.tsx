"use client";

import * as React from "react";
import Link from "next/link";
import { DownloadIcon, PlusIcon } from "lucide-react";
import { useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { StatusBadge } from "@/components/status";
import { SessionDialog, download, toCSV, type Draft } from "@/components/session-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, formatTime, isOverdue, isSuperAdmin } from "@/lib/rules";
import type { ScheduleBlock, Session } from "@/lib/types";
import { cn } from "@/lib/utils";

type Entry =
  | { kind: "session"; date: string; start: string; end: string; session: Session }
  | { kind: "block"; date: string; start: string; end: string; label: string; activityIds: string[]; noSponsors?: boolean; place?: string };

function Agenda() {
  const store = useStore();
  const { state } = store;
  const ev = state.events[0];
  const [activity, setActivity] = React.useState("all");
  const [editing, setEditing] = React.useState<Session | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [block, setBlock] = React.useState<{ ids: string[]; b?: ScheduleBlock } | null>(null);
  const superAdmin = isSuperAdmin(store.me);

  const show = (activityId: string) => activity === "all" || activity === activityId;

  // Sessions, plus activity time blocks. Blocks with the same time and label merge (the exhibit hall hosts several areas).
  const entries: Entry[] = [];
  for (const s of state.sessions) if (show(s.activityId)) entries.push({ kind: "session", date: s.date, start: s.start, end: s.end, session: s });
  for (const a of state.activities) {
    if (!show(a.id)) continue;
    for (const b of a.schedule ?? []) {
      const same = entries.find((e) => e.kind === "block" && e.date === b.date && e.start === b.start && e.end === b.end && e.label === b.label && e.place === b.place);
      if (same && same.kind === "block") same.activityIds.push(a.id);
      else entries.push({ kind: "block", ...b, activityIds: [a.id] });
    }
  }
  entries.sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start) || (a.kind === "block" ? -1 : 1));
  const days = [...new Set(entries.map((e) => e.date))].sort();

  const blank: Draft = React.useMemo(
    () => ({ title: "", activityId: "a_theater", date: ev.startDate, start: "10:00", end: "10:20", place: "Booth 4211 theater", speakerIds: [] }),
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
        description={`Sessions, show hours and sponsored areas by day. Times are ${ev.timezoneLabel}. Session changes go in the activity log.`}
        actions={
          <>
            <Button variant="outline" onClick={() => download(`${ev.name.replace(/\W+/g, "_")}_sessions.csv`, toCSV(state))}>
              <DownloadIcon /> Export CSV
            </Button>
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
      <div className="mb-6 w-56">
        <NativeSelect value={activity} onChange={(e) => setActivity(e.target.value)} aria-label="Activity">
          <option value="all">All activities</option>
          {state.activities.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className="space-y-8">
        {days.map((day) => (
          <section key={day}>
            <h2 className="mb-3 font-semibold">{formatDate(day, { weekday: "long", month: "long", day: "numeric" })}</h2>
            <Card className="py-2">
              <ol className="divide-y">
                {entries
                  .filter((e) => e.date === day)
                  .map((e) => (
                    <li key={e.kind === "session" ? e.session.id : `${e.label}${e.start}${e.activityIds.join()}`} className="grid gap-x-6 gap-y-2 px-6 py-4 sm:grid-cols-[8rem_1fr]">
                      <div className="text-sm tabular-nums">
                        <span className="font-medium">{formatTime(e.start)}</span>
                        <span className="text-muted-foreground"> to {formatTime(e.end)}</span>
                      </div>
                      {e.kind === "session" ? <SessionEntry s={e.session} onEdit={() => setEditing(e.session)} /> : <BlockEntry
                          label={e.label}
                          activityIds={e.activityIds}
                          noSponsors={e.noSponsors}
                          place={e.place}
                          onEdit={superAdmin ? () => setBlock({ ids: e.activityIds, b: { date: e.date, start: e.start, end: e.end, label: e.label, place: e.place, noSponsors: e.noSponsors } }) : undefined}
                        />}
                    </li>
                  ))}
              </ol>
            </Card>
          </section>
        ))}
        {days.length === 0 && <p className="text-muted-foreground text-sm">Nothing scheduled for this activity.</p>}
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

function SessionEntry({ s, onEdit }: { s: Session; onEdit: () => void }) {
  const { state } = useStore();
  const act = state.activities.find((a) => a.id === s.activityId);
  const deck = state.deliverables.find((d) => d.ownerId === s.id && d.type === "deck");
  const overdue = state.deliverables.filter((d) => d.ownerId === s.id && isOverdue(d)).length;
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{act?.name}</Badge>
          <span className="font-medium">{s.title}</span>
        </div>
        <p className="text-muted-foreground text-sm">{s.place}</p>
        <p className="text-sm">
          {s.speakerIds.map((id, i) => {
            const p = state.participants.find((x) => x.id === id);
            return (
              <React.Fragment key={id}>
                {i > 0 && ", "}
                <Link className="hover:underline" href={`/admin/speaker/?id=${id}`}>
                  {p?.name}
                </Link>
                <span className="text-muted-foreground"> ({p?.company})</span>
              </React.Fragment>
            );
          })}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
        {deck && (
          <Link href={`/item/?id=${deck.id}`} className="flex items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">Presentation</span>
            <StatusBadge d={deck} />
          </Link>
        )}
        <Button variant="ghost" size="sm" onClick={onEdit}>
          Edit
        </Button>
      </div>
    </div>
  );
}

function BlockEntry({ label, activityIds, noSponsors, place, onEdit }: { label: string; activityIds: string[]; noSponsors?: boolean; place?: string; onEdit?: () => void }) {
  const { state } = useStore();
  const acts = activityIds.map((id) => state.activities.find((a) => a.id === id)!);
  const places = place ? [place] : [...new Set(acts.map((a) => a.place.split(",")[0]))];
  return (
    <div className="relative space-y-1.5 pr-14">
      {onEdit && (
        <Button variant="ghost" size="sm" className="absolute top-0 right-0" onClick={onEdit}>
          Edit
        </Button>
      )}
      <p className="font-medium">{label}</p>
      <p className="text-muted-foreground text-sm">{places.join(" · ")}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {noSponsors && <span className="text-muted-foreground">{acts.map((a) => a.name).join(", ")}</span>}
        {!noSponsors && acts.map((a) => {
          const sponsors = [...new Set(state.sponsorships.filter((s) => s.activityId === a.id).map((s) => s.sponsor))];
          return (
            <span key={a.id} className={cn(sponsors.length === 0 && "text-muted-foreground")}>
              <span className="text-muted-foreground">{a.name}: </span>
              {sponsors.length === 0
                ? "no sponsor yet"
                : sponsors.map((sp, i) => (
                    <React.Fragment key={sp}>
                      {i > 0 && ", "}
                      <Link className="hover:underline" href={`/admin/sponsor/?s=${encodeURIComponent(sp)}#${state.sponsorships.find((s) => s.sponsor === sp && s.activityId === a.id)?.id}`}>
                        {sp}
                      </Link>
                    </React.Fragment>
                  ))}
            </span>
          );
        })}
      </div>
    </div>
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
            <legend className="text-sm font-medium">Areas</legend>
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
