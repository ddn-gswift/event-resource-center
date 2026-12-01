"use client";

import * as React from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Activity, Fixture, ScheduleBlock } from "@/lib/types";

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
  const setFixture = (i: number, patch: Partial<Fixture>) => set("fixtures", a.fixtures.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const venues = [...new Set(state.activities.map((x) => x.venue))];

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{initial ? `Edit ${initial.name}` : "Add an activity"}</DialogTitle>
          <DialogDescription>An activity happens at a venue. It has its own times, and fixtures that sponsors brand or play content on.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            saveActivity({ ...a, name: a.name.trim(), venue: a.venue.trim(), place: a.place.trim(), fixtures: a.fixtures.filter((f) => f.name.trim()).map((f) => ({ ...f, guidelines: f.guidelines?.map((g) => g.trim()).filter(Boolean), proofParts: f.proofParts?.map((x) => x.trim()).filter(Boolean) })) });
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
              <Input id="a-venue" required list="a-venues" value={a.venue} onChange={(e) => set("venue", e.target.value)} placeholder="For example: DDN Booth 4211" />
              <datalist id="a-venues">
                {venues.map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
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

          {a.usedBy === "Sponsors" && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Fixtures</legend>
              <p className="text-muted-foreground text-xs">
                What&apos;s physically here. &quot;They supply&quot; means the sponsor sends the file or brings the kit. &quot;We build&quot; means DDN makes it and the sponsor approves a proof.
              </p>
              {a.fixtures.map((f, i) => (
                <div key={f.id} className="space-y-2 rounded-md border p-3">
                  <div className="grid gap-2 sm:grid-cols-[1fr_10rem_12rem_6rem_auto]">
                    <Input aria-label="Fixture name" placeholder="Name, like LED Column" value={f.name} onChange={(e) => setFixture(i, { name: e.target.value })} />
                    <NativeSelect aria-label="Kind" value={f.kind} onChange={(e) => setFixture(i, { kind: e.target.value as Fixture["kind"], supplies: e.target.value === "supply" ? f.supplies ?? "loop" : undefined })}>
                      <option value="supply">They supply</option>
                      <option value="build">We build</option>
                    </NativeSelect>
                    {f.kind === "supply" ? (
                      <NativeSelect aria-label="What they send" value={f.supplies ?? "loop"} onChange={(e) => setFixture(i, { supplies: e.target.value as Fixture["supplies"] })}>
                        <option value="artwork">Artwork (print)</option>
                        <option value="loop">Video loop</option>
                        <option value="screen">Screen: loop, laptop or Mac mini</option>
                      </NativeSelect>
                    ) : (
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={!!f.needsContent} onChange={(e) => setFixture(i, { needsContent: e.target.checked })} />
                        Needs messaging and graphics
                      </label>
                    )}
                    <Input type="number" min={1} aria-label="How many" title="How many sponsors it can be sold to" value={f.quantity} onChange={(e) => setFixture(i, { quantity: Math.max(1, Number(e.target.value) || 1) })} />
                    <Button type="button" variant="ghost" size="icon" aria-label="Remove fixture" onClick={() => set("fixtures", a.fixtures.filter((_, j) => j !== i))}>
                      <Trash2Icon />
                    </Button>
                  </div>
                  <Textarea
                    rows={2}
                    className="text-xs"
                    aria-label="Guidelines"
                    placeholder="Guidelines the sponsor sees on this task, one per line"
                    value={(f.guidelines ?? []).join("\n")}
                    onChange={(e) => setFixture(i, { guidelines: e.target.value.split("\n") })}
                  />
                  {f.kind === "build" && (
                    <Input
                      className="text-xs"
                      aria-label="Pieces to proof"
                      placeholder="Pieces to proof separately, comma separated (optional). For example: Mirrors, Coasters, Gobo"
                      value={(f.proofParts ?? []).join(", ")}
                      onChange={(e) => setFixture(i, { proofParts: e.target.value ? e.target.value.split(",").map((x) => x.trimStart()) : undefined })}
                    />
                  )}
                  {f.kind === "supply" && f.supplies === "artwork" && (
                    <Input
                      className="text-xs"
                      aria-label="Template"
                      placeholder="Template link for the sponsor (optional)"
                      value={f.templates?.[0]?.href ?? ""}
                      onChange={(e) => setFixture(i, { templates: e.target.value ? [{ label: `${f.name} template`, href: e.target.value }] : undefined })}
                    />
                  )}
                </div>
              ))}
              <Button type="button" variant="outline" size="sm" onClick={() => set("fixtures", [...a.fixtures, { id: uid("f"), name: "", kind: "build", needsContent: false, quantity: 1 }])}>
                <PlusIcon /> Add fixture
              </Button>
              <p className="text-muted-foreground text-xs">The number is how many sponsors each fixture can be sold to. Packages can&apos;t oversell it.</p>
            </fieldset>
          )}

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
