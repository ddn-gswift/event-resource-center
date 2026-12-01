"use client";

import * as React from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Experience, ScheduleBlock } from "@/lib/types";

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 8)}`;

/** Add or edit an experience: its activity, where it is in the venue, when it runs, and its spaces. */
export function ExperienceEditor({ initial, onClose }: { initial?: Experience; onClose: () => void }) {
  const { state, saveExperience, deleteExperience } = useStore();
  const ev = state.events[0];
  const [a, setA] = React.useState<Experience>(
    initial ?? { id: uid("a"), eventId: ev.id, name: "", activityId: state.activities[0]?.id ?? "", place: "", usedBy: "Sponsors", schedule: [{ date: ev.startDate, start: "10:00", end: "18:00" }], spaces: [], guidelines: [] }
  );
  const [error, setError] = React.useState("");
  const set = <K extends keyof Experience>(k: K, v: Experience[K]) => setA((x) => ({ ...x, [k]: v }));
  const setBlock = (i: number, patch: Partial<ScheduleBlock>) => set("schedule", a.schedule.map((b, j) => (j === i ? { ...b, ...patch } : b)));

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? `Edit ${initial.name}` : "Add an experience"}</DialogTitle>
          <DialogDescription>Where it happens, when, and what can be sold there.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            saveExperience({ ...a, name: a.name.trim(), place: a.place.trim(), spaces: a.spaces.filter((x) => x.name.trim()).map((x) => ({ ...x, name: x.name.trim() })) });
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
              <NativeSelect id="a-used" value={a.usedBy} onChange={(e) => set("usedBy", e.target.value as Experience["usedBy"])}>
                <option value="Sponsors">Sponsorships</option>
                <option value="Speakers">Sessions</option>
                <option value="Other">Agenda only</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="a-activity">Activity</Label>
              <NativeSelect id="a-activity" required value={a.activityId} onChange={(e) => set("activityId", e.target.value)}>
                <option value="" disabled>
                  Choose an activity
                </option>
                {state.activities.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} ({x.venueName})
                  </option>
                ))}
              </NativeSelect>
              <p className="text-muted-foreground text-xs">New activities and venues are added on the Activities tab.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="a-place">Where in the venue</Label>
              <Input id="a-place" required value={a.place} onChange={(e) => set("place", e.target.value)} placeholder="For example: Main Stage" />
            </div>
          </div>

          {a.usedBy === "Sponsors" && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Spaces</legend>
              <p className="text-muted-foreground text-xs">What packages here use up. A named spot (Left Station, Floor 2) is sold once. A pool (Partner Tables) can be sold as many times as you set.</p>
              {a.spaces.map((x, i) => {
                const inUse = state.sponsorships.some((sh) => sh.spaceId === x.id) || state.packages.some((p) => p.spaceIds?.includes(x.id));
                return (
                  <div key={x.id} className="grid grid-cols-[1fr_6rem_auto] gap-2">
                    <Input aria-label="Space name" required placeholder="Left Station" value={x.name} onChange={(e) => set("spaces", a.spaces.map((y, j) => (j === i ? { ...y, name: e.target.value } : y)))} />
                    <Input
                      aria-label="How many"
                      title="How many can be sold at once"
                      type="number"
                      min={1}
                      value={x.count}
                      onChange={(e) => set("spaces", a.spaces.map((y, j) => (j === i ? { ...y, count: Math.max(1, Number(e.target.value) || 1) } : y)))}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove space"
                      disabled={inUse}
                      title={inUse ? "In use by a package or sponsor" : undefined}
                      onClick={() => set("spaces", a.spaces.filter((_, j) => j !== i))}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                );
              })}
              <Button type="button" variant="outline" size="sm" onClick={() => set("spaces", [...a.spaces, { id: uid("sp"), name: "", count: 1 }])}>
                <PlusIcon /> Add space
              </Button>
            </fieldset>
          )}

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
                  const why = deleteExperience(initial.id);
                  if (why) setError(why);
                  else onClose();
                }}
              >
                Delete experience
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit">Save experience</Button>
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
