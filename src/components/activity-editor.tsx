"use client";

import * as React from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Activity, ScheduleBlock } from "@/lib/types";

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 8)}`;

/** Add or edit an activity: where it is, when it runs (one row per day), and its fixtures. */
export function ActivityEditor({ initial, onClose }: { initial?: Activity; onClose: () => void }) {
  const { state, saveActivity, deleteActivity } = useStore();
  const ev = state.events[0];
  const [a, setA] = React.useState<Activity>(
    initial ?? { id: uid("a"), eventId: ev.id, name: "", venue: state.activities[0]?.venue ?? "", place: "", usedBy: "Sponsors", schedule: [{ date: ev.startDate, start: "10:00", end: "18:00" }], fixtures: [], guidelines: [] }
  );
  const [error, setError] = React.useState("");
  const set = <K extends keyof Activity>(k: K, v: Activity[K]) => setA((x) => ({ ...x, [k]: v }));
  const setBlock = (i: number, patch: Partial<ScheduleBlock>) => set("schedule", a.schedule.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const venues = [...new Set(state.activities.map((x) => x.venue))];
  const [newVenue, setNewVenue] = React.useState(false);

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? `Edit ${initial.name}` : "Add an activity"}</DialogTitle>
          <DialogDescription>Where it happens and when. Fixtures are set up on the Fixtures tab.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            saveActivity({ ...a, name: a.name.trim(), venue: a.venue.trim(), place: a.place.trim(),  });
            onClose();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="a-name">Name</Label>
              <Input id="a-name" required value={a.name} onChange={(e) => set("name", e.target.value)} placeholder="For example: Pints and Petabytes" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="a-used">Holds</Label>
              <NativeSelect id="a-used" value={a.usedBy} onChange={(e) => set("usedBy", e.target.value as Activity["usedBy"])}>
                <option value="Sponsors">Sponsorships</option>
                <option value="Speakers">Sessions</option>
                <option value="Other">Agenda only</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="a-venue">Venue</Label>
              <NativeSelect
                id="a-venue"
                required
                value={newVenue ? "__new__" : a.venue}
                onChange={(e) => {
                  if (e.target.value === "__new__") {
                    setNewVenue(true);
                    set("venue", "");
                  } else {
                    setNewVenue(false);
                    set("venue", e.target.value);
                  }
                }}
              >
                <option value="" disabled>
                  Choose a venue
                </option>
                {venues.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
                <option value="__new__">New venue…</option>
              </NativeSelect>
              {newVenue && <Input aria-label="New venue name" required autoFocus value={a.venue} onChange={(e) => set("venue", e.target.value)} placeholder="For example: Celeste, 111 W Hubbard St" />}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="a-place">Where in the venue</Label>
              <Input id="a-place" required value={a.place} onChange={(e) => set("place", e.target.value)} placeholder="For example: Booth bar and LED Column" />
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Times</legend>
            <p className="text-muted-foreground text-xs">One row per day it runs. Sessions have to fit inside these.</p>
            {a.schedule.map((b, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[11rem_8rem_8rem_1fr_auto]">
                <Input type="date" aria-label="Date" value={b.date} onChange={(e) => setBlock(i, { date: e.target.value })} />
                <Input type="time" aria-label="Start" value={b.start} onChange={(e) => setBlock(i, { start: e.target.value })} />
                <Input type="time" aria-label="End" value={b.end} onChange={(e) => setBlock(i, { end: e.target.value })} />
                <Input aria-label="Label" placeholder="Label (optional)" value={b.label ?? ""} onChange={(e) => setBlock(i, { label: e.target.value || undefined })} />
                <Button type="button" variant="ghost" size="icon" aria-label="Remove time" onClick={() => set("schedule", a.schedule.filter((_, j) => j !== i))}>
                  <Trash2Icon />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const last = a.schedule[a.schedule.length - 1];
                const next = last ? { ...last, date: nextDay(last.date) } : { date: ev.startDate, start: "10:00", end: "18:00" };
                set("schedule", [...a.schedule, next]);
              }}
            >
              <PlusIcon /> Add a day
            </Button>
          </fieldset>

          {error && <p className="text-destructive text-sm">{error}</p>}
          <DialogFooter className="sm:justify-between">
            {initial ? (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={() => {
                  if (!confirm(`Delete ${initial.name}? Its packages go too.`)) return;
                  const why = deleteActivity(initial.id);
                  if (why) setError(why);
                  else onClose();
                }}
              >
                Delete activity
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit">Save activity</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function nextDay(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(y, m - 1, d + 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}
