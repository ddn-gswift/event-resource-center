"use client";

import * as React from "react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { describeContent, formatDate, formatTime, STATUS_LABEL } from "@/lib/rules";
import type { AppState, Session } from "@/lib/types";

export function toCSV(state: AppState) {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const header = ["Date", "Start", "End", "Activity", "Place", "Session", "Speakers", "Companies", "Presentation status", "Presentation file or link", "Presentation submitted"];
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

export function download(name: string, text: string) {
  const blob = new Blob([text], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export type Draft = Omit<Session, "id" | "eventId">;

/** Sessions in the same location whose times overlap this one. */
export function overlaps(sessions: Session[], draft: Draft, ignoreId?: string) {
  return sessions.filter((s) => s.id !== ignoreId && s.activityId === draft.activityId && s.date === draft.date && draft.start < s.end && s.start < draft.end);
}

export function SessionDialog({
  open,
  onOpenChange,
  initial,
  onSave,
  title,
  sessionId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial: Draft;
  onSave: (d: Draft) => void;
  title: string;
  sessionId?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Changes show on the speaker&apos;s page straight away and land in the activity log.</DialogDescription>
        </DialogHeader>
        {/* Content unmounts on close, so the form starts fresh from `initial` each time it opens. */}
        <SessionForm
          sessionId={sessionId}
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

function SessionForm({ initial, onSave, sessionId }: { initial: Draft; onSave: (d: Draft) => void; sessionId?: string }) {
  const { state } = useStore();
  const [draft, setDraft] = React.useState<Draft>(initial);
  const speakers = state.participants.filter((p) => p.role === "speaker");
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const clash = overlaps(state.sessions, draft, sessionId);
  // Sessions sit inside the activity's own times (booth theater runs Tue to Thu, 10am to 6pm).
  const act = state.activities.find((a) => a.id === draft.activityId);
  const fits = !act || act.schedule.some((b) => b.date === draft.date && b.start <= draft.start && draft.end <= (b.end < b.start ? "24:00" : b.end));
  const runs = (act?.schedule ?? []).map((b) => `${formatDate(b.date, { weekday: "short", month: "short", day: "numeric" })} ${formatTime(b.start)} to ${formatTime(b.end)}`).join("; ");

  return (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.end <= draft.start || clash.length || !fits) return;
            // The place comes from the location, so nobody has to type it.
            onSave({ ...draft, place: state.activities.find((a) => a.id === draft.activityId)?.place ?? draft.place });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="title">Session title</Label>
            <Input id="title" required value={draft.title} onChange={(e) => set("title", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity">Activity</Label>
            <NativeSelect id="activity" value={draft.activityId} onChange={(e) => set("activityId", e.target.value)}>
              {[...new Set(state.activities.filter((a) => a.usedBy === "Speakers").map((a) => a.venue))].map((venue) => (
                <optgroup key={venue} label={venue}>
                  {state.activities
                    .filter((a) => a.usedBy === "Speakers" && a.venue === venue)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </optgroup>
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
              Add a new speaker first with Add speaker.
            </p>
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!draft.requiresPop} onChange={(e) => set("requiresPop", e.target.checked)} />
            Requires proof of performance
          </label>
          {draft.end <= draft.start && <p className="text-destructive text-sm">The end time needs to be after the start time.</p>}
          {!fits && draft.end > draft.start && (
            <p className="text-destructive text-sm">
              {act?.name} runs {runs || "at no set times yet"}. Pick a time inside those, or change the activity&apos;s times in Setup.
            </p>
          )}
          {clash.length > 0 && (
            <p className="text-destructive text-sm">
              This overlaps {clash.map((c) => `"${c.title}" (${formatTime(c.start)} to ${formatTime(c.end)})`).join(" and ")} in the same activity. Change the time.
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={draft.speakerIds.length === 0 || draft.end <= draft.start || clash.length > 0 || !fits}>
              Save
            </Button>
          </DialogFooter>
        </form>
  );
}

