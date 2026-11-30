"use client";

import * as React from "react";
import Link from "next/link";
import { DownloadIcon, PlusIcon } from "lucide-react";
import { useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { StatusBadge } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { describeContent, formatDate, formatTime, STATUS_LABEL } from "@/lib/rules";
import type { AppState, Session } from "@/lib/types";

function toCSV(state: AppState) {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const header = ["Date", "Start", "End", "Activity", "Place", "Session", "Speakers", "Companies", "Deck status", "Deck file or link", "Deck submitted"];
  const rows = [...state.sessions]
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))
    .map((s) => {
      const speakers = s.speakerIds.map((id) => state.participants.find((p) => p.id === id)).filter(Boolean);
      const deck = state.deliverables.find((d) => d.ownerId === s.id && d.type === "deck");
      const last = deck ? [...deck.submissions].reverse().find((x) => !x.isProof) : undefined;
      return [
        s.date,
        s.start,
        s.end,
        state.activities.find((a) => a.id === s.activityId)?.name ?? "",
        s.place,
        s.title,
        speakers.map((p) => p!.name).join("; "),
        [...new Set(speakers.map((p) => p!.company))].join("; "),
        deck ? STATUS_LABEL[deck.status] : "",
        last ? describeContent(last.content) : "",
        last ? last.at : "",
      ];
    });
  return [header, ...rows].map((r) => r.map(esc).join(",")).join("\n");
}

function download(name: string, text: string) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

type Draft = Omit<Session, "id" | "eventId">;

function SessionDialog({ open, onOpenChange, initial, onSave, title }: { open: boolean; onOpenChange: (v: boolean) => void; initial: Draft; onSave: (d: Draft) => void; title: string }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Changes show on the speaker&apos;s page straight away and land in the activity log.</DialogDescription>
        </DialogHeader>
        {/* Content unmounts on close, so the form starts fresh from `initial` each time it opens. */}
        <SessionForm
          initial={initial}
          onSave={(d) => {
            onSave(d);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function SessionForm({ initial, onSave }: { initial: Draft; onSave: (d: Draft) => void }) {
  const { state } = useStore();
  const [draft, setDraft] = React.useState<Draft>(initial);
  const speakers = state.participants.filter((p) => p.role === "speaker");
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  return (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(draft);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="title">Session title</Label>
            <Input id="title" required value={draft.title} onChange={(e) => set("title", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity">Activity</Label>
            <NativeSelect id="activity" value={draft.activityId} onChange={(e) => set("activityId", e.target.value)}>
              {state.activities
                .filter((a) => a.usedBy.includes("Speakers"))
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
            </NativeSelect>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="date">Date</Label>
              <Input id="date" type="date" required value={draft.date} onChange={(e) => set("date", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="start">Start</Label>
              <Input id="start" type="time" required value={draft.start} onChange={(e) => set("start", e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="end">End</Label>
              <Input id="end" type="time" required value={draft.end} onChange={(e) => set("end", e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="place">Place</Label>
            <Input id="place" required value={draft.place} onChange={(e) => set("place", e.target.value)} />
          </div>
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Speakers</legend>
            <div className="grid max-h-40 grid-cols-2 gap-1 overflow-y-auto rounded-md border p-2">
              {speakers.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={draft.speakerIds.includes(p.id)}
                    onChange={(e) => set("speakerIds", e.target.checked ? [...draft.speakerIds, p.id] : draft.speakerIds.filter((x) => x !== p.id))}
                  />
                  {p.name} <span className="text-muted-foreground text-xs">{p.company}</span>
                </label>
              ))}
            </div>
            <p className="text-muted-foreground text-xs">
              New speakers are added on the <Link className="underline" href="/admin/people/">People</Link> page.
            </p>
          </fieldset>
          <DialogFooter>
            <Button type="submit" disabled={draft.speakerIds.length === 0}>
              Save
            </Button>
          </DialogFooter>
        </form>
  );
}

function Schedule() {
  const store = useStore();
  const { state } = store;
  const ev = state.events[0];
  const [editing, setEditing] = React.useState<Session | null>(null);
  const [adding, setAdding] = React.useState(false);

  const sorted = [...state.sessions].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const days = [...new Set(sorted.map((s) => s.date))];
  const blank: Draft = React.useMemo(
    () => ({ title: "", activityId: "a_theater", date: ev.startDate, start: "10:00", end: "10:20", place: "Booth 4211 theater", speakerIds: [] }),
    [ev.startDate]
  );
  const editInitial = React.useMemo<Draft>(() => (editing ? { title: editing.title, activityId: editing.activityId, date: editing.date, start: editing.start, end: editing.end, place: editing.place, speakerIds: editing.speakerIds } : blank), [editing, blank]);

  return (
    <>
      <PageHeader
        title="Schedule"
        description={`Sessions and speakers. Times are ${ev.timezoneLabel}. Edit on the fly on site; every change is logged.`}
        actions={
          <>
            <Button variant="outline" onClick={() => download(`${ev.name.replace(/\W+/g, "_")}_sessions.csv`, toCSV(state))}>
              <DownloadIcon /> Export CSV
            </Button>
            <Button onClick={() => setAdding(true)}>
              <PlusIcon /> Add session
            </Button>
          </>
        }
      />
      <div className="space-y-6">
        {days.map((day) => (
          <div key={day}>
            <h2 className="mb-2 font-semibold">{formatDate(day, { weekday: "long", month: "long", day: "numeric" })}</h2>
            <Card className="py-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-32 pl-4">Time</TableHead>
                    <TableHead>Session</TableHead>
                    <TableHead>Speakers</TableHead>
                    <TableHead>Deck</TableHead>
                    <TableHead className="pr-4" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted
                    .filter((s) => s.date === day)
                    .map((s) => {
                      const deck = state.deliverables.find((d) => d.ownerId === s.id && d.type === "deck");
                      const act = state.activities.find((a) => a.id === s.activityId);
                      return (
                        <TableRow key={s.id}>
                          <TableCell className="pl-4">
                            {formatTime(s.start)} to {formatTime(s.end)}
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <div className="font-medium">{s.title}</div>
                            <div className="text-muted-foreground text-xs">
                              {act?.name} · {s.place}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            {s.speakerIds.map((id) => {
                              const p = state.participants.find((x) => x.id === id);
                              return (
                                <div key={id} className="text-sm">
                                  {p?.name} <span className="text-muted-foreground">{p?.company}</span>
                                </div>
                              );
                            })}
                          </TableCell>
                          <TableCell>
                            {deck && (
                              <Link href={`/item/?id=${deck.id}`}>
                                <StatusBadge d={deck} />
                              </Link>
                            )}
                          </TableCell>
                          <TableCell className="pr-4 text-right">
                            <Button variant="ghost" size="sm" onClick={() => setEditing(s)}>
                              Edit
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
              </Table>
            </Card>
          </div>
        ))}
      </div>

      <SessionDialog
        title="Edit session"
        open={!!editing}
        onOpenChange={(v) => !v && setEditing(null)}
        initial={editInitial}
        onSave={(d) => editing && store.updateSession(editing.id, d)}
      />
      <SessionDialog title="Add session" open={adding} onOpenChange={setAdding} initial={blank} onSave={(d) => store.addSession(d)} />
    </>
  );
}

export default function SchedulePage() {
  return (
    <RequireRole role="admin">
      <Schedule />
    </RequireRole>
  );
}
