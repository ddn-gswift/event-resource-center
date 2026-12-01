"use client";

import * as React from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useStore } from "@/lib/store";
import { sponsorPackageItems } from "@/lib/generate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { daysBetween } from "@/lib/rules";
import type { PackageItem, PackageOption, PackageTemplate, SampleImage } from "@/lib/types";
import { SamplesEditor } from "@/components/samples";

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 8)}`;

/** A new speaker package starts with these tasks. Dates are set here, per package. */
const SPEAKER_ITEMS: PackageItem[] = [
  { key: "profile", type: "profile", label: "Speaker profile", dueDate: "", per: "speaker", slots: ["headshot", "logo_full", "logo_knockout"] },
  { key: "presentation", type: "deck", label: "Presentation", dueDate: "", per: "session" },
  { key: "pop_request", type: "pop_form", label: "POP request", dueDate: "", per: "session", pop: true },
  { key: "pop_delivery", type: "pop_report", label: "Proof of performance", dueDate: "", per: "session", pop: true },
];

export function PackageEditor({ initial, kind, activityId, onClose }: { initial?: PackageTemplate; kind: PackageTemplate["kind"]; activityId?: string; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? `Edit ${initial.name}` : `New ${kind} package`}</DialogTitle>
          <DialogDescription>
            What they get, which fixtures it uses, and a due date for each task. People already on this package get new tasks and the new dates, unless a date was moved by hand.
          </DialogDescription>
        </DialogHeader>
        <PackageForm initial={initial} kind={kind} activityId={activityId} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function PackageForm({ initial, kind, activityId: startActivity, onDone }: { initial?: PackageTemplate; kind: PackageTemplate["kind"]; activityId?: string; onDone: () => void }) {
  const { state, savePackage } = useStore();
  const ev = state.events[0];
  const activities = state.activities.filter((a) => a.usedBy === (kind === "sponsor" ? "Sponsors" : "Speakers"));
  const [name, setName] = React.useState(initial?.name ?? "");
  const [activityId, setActivityId] = React.useState(initial?.activityId ?? startActivity ?? activities[0]?.id ?? "");
  const [particulars, setParticulars] = React.useState((initial?.particulars ?? []).join("\n"));
  const [fixtureIds, setFixtureIds] = React.useState<string[]>(initial?.fixtureIds ?? []);
  const [optionLabel, setOptionLabel] = React.useState(initial?.optionLabel ?? "Side");
  const [options, setOptions] = React.useState<PackageOption[]>(initial?.options ?? []);
  const [perDay, setPerDay] = React.useState(!!initial?.perDay);
  const [samples, setSamples] = React.useState<SampleImage[]>(initial?.samples ?? []);
  const [items, setItems] = React.useState<PackageItem[]>(initial?.items ?? (kind === "speaker" ? SPEAKER_ITEMS : []));
  const activity = state.activities.find((a) => a.id === activityId);

  // Sponsor tasks follow the fixtures. Dates and guidelines already set are kept; new tasks start without a date.
  const allFixtures = [...new Set([...fixtureIds, ...options.flatMap((o) => o.fixtureIds)])];
  const known = new Set(items.map((i) => i.key));
  const taskList: PackageItem[] =
    kind === "speaker" || !activity ? items : sponsorPackageItems(ev, activity, allFixtures, items).map((i) => (known.has(i.key) ? i : { ...i, dueDate: "" }));
  const setTask = (key: string, patch: Partial<PackageItem>) => {
    const base = taskList.map((i) => (i.key === key ? { ...i, ...patch } : i));
    setItems(base);
  };
  const toggle = (list: string[], id: string, on: boolean) => (on ? [...list, id] : list.filter((x) => x !== id));
  const missingDates = taskList.filter((i) => !i.dueDate).length;

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (missingDates) return;
        savePackage({
          id: initial?.id ?? uid("pk"),
          kind,
          activityId,
          name: name.trim(),
          particulars: particulars.split("\n").map((s) => s.trim()).filter(Boolean),
          fixtureIds,
          samples: samples.length ? samples : undefined,
          perDay: kind === "sponsor" && perDay ? true : undefined,
          options: options.length ? options.filter((o) => o.name.trim()) : undefined,
          optionLabel: options.length ? optionLabel : undefined,
          items: taskList.map((i) => ({ ...i, guidelines: i.guidelines?.map((g) => g.trim()).filter(Boolean) })),
        });
        onDone();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pk-name">Name</Label>
          <Input id="pk-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "sponsor" ? "For example: Demo zone, half takeover" : "For example: Booth theater session"} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pk-act">Activity</Label>
          <NativeSelect
            id="pk-act"
            value={activityId}
            disabled={!!initial}
            onChange={(e) => {
              setActivityId(e.target.value);
              setFixtureIds([]);
              setOptions([]);
              if (kind === "sponsor") setItems([]);
            }}
          >
            {activities.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pk-inc">What&apos;s included</Label>
        <Textarea id="pk-inc" rows={4} value={particulars} onChange={(e) => setParticulars(e.target.value)} placeholder="One per line. This is what they see first." />
      </div>

      {kind === "sponsor" && (
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={perDay} onChange={(e) => setPerDay(e.target.checked)} />
          <span>
            <span className="font-medium">Sold by the day</span>
            <span className="text-muted-foreground block text-xs">Each day of the activity is a separate sale, like a demo zone takeover. Leave off for things sold once for the event, like an After Dark floor.</span>
          </span>
        </label>
      )}
      {kind === "sponsor" && <SamplesEditor value={samples} onChange={setSamples} />}

      {kind === "sponsor" && activity && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Fixtures</legend>
          {activity.fixtures.length === 0 ? (
            <p className="text-muted-foreground text-sm">{activity.name} has no fixtures yet. Add them on the activity first.</p>
          ) : (
            <div className="grid gap-1 sm:grid-cols-2">
              {activity.fixtures.map((f) => (
                <label key={f.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={fixtureIds.includes(f.id)} onChange={(e) => setFixtureIds(toggle(fixtureIds, f.id, e.target.checked))} />
                  {f.name} <span className="text-muted-foreground text-xs">{f.kind === "supply" ? "they supply" : "we build"}</span>
                </label>
              ))}
            </div>
          )}

          <div className="space-y-2 pt-2">
            <p className="text-muted-foreground text-xs">Options are for packages sold in versions, like a half takeover on the left or the right. The sponsor gets the fixtures above plus the ones in the option picked.</p>
            {options.length > 0 && (
              <div className="flex items-center gap-2">
                <Label htmlFor="pk-optlabel" className="shrink-0">
                  Option name
                </Label>
                <Input id="pk-optlabel" className="max-w-40" value={optionLabel} onChange={(e) => setOptionLabel(e.target.value)} />
              </div>
            )}
            {options.map((o, i) => (
              <div key={i} className="space-y-1 rounded-md border p-3">
                <div className="flex gap-2">
                  <Input aria-label="Option" placeholder="Left" value={o.name} onChange={(e) => setOptions(options.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                  <Button type="button" variant="ghost" size="icon" aria-label="Remove option" onClick={() => setOptions(options.filter((_, j) => j !== i))}>
                    <Trash2Icon />
                  </Button>
                </div>
                <div className="grid gap-1 sm:grid-cols-2">
                  {activity.fixtures
                    .filter((f) => !fixtureIds.includes(f.id))
                    .map((f) => (
                      <label key={f.id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={o.fixtureIds.includes(f.id)} onChange={(e) => setOptions(options.map((x, j) => (j === i ? { ...x, fixtureIds: toggle(x.fixtureIds, f.id, e.target.checked) } : x)))} />
                        {f.name}
                      </label>
                    ))}
                </div>
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setOptions([...options, { name: "", fixtureIds: [] }])}>
              <PlusIcon /> Add option
            </Button>
          </div>
        </fieldset>
      )}

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Tasks and due dates</legend>
        {kind === "sponsor" && <p className="text-muted-foreground text-xs">Brand files and POP come with every sponsorship. The rest follow the fixtures. POP tasks only go to sponsors tagged as needing it.</p>}
        <ul className="divide-y rounded-md border">
          {taskList.map((it) => (
            <li key={it.key} className="space-y-2 p-3">
              <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_11rem_10rem]">
                <Input aria-label="Task name" value={it.label} onChange={(e) => setTask(it.key, { label: e.target.value })} />
                <Input type="date" aria-label={`${it.label} due date`} required value={it.dueDate} onChange={(e) => setTask(it.key, { dueDate: e.target.value })} />
                <span className="text-muted-foreground text-xs">
                  {!it.dueDate ? "Set a date" : it.type === "pop_report" ? `${daysBetween(ev.endDate, it.dueDate)} days after the show` : `${daysBetween(it.dueDate, ev.startDate)} days before the show`}
                  {kind === "speaker" && <span className="block">{it.per === "session" ? "Per session" : "Per speaker"}</span>}
                </span>
              </div>
              {it.type !== "pop_form" && it.type !== "pop_report" && (
                <Textarea
                  rows={2}
                  className="text-xs"
                  aria-label={`${it.label} guidelines`}
                  placeholder="Guidelines for this task, one per line"
                  value={(it.guidelines ?? []).join("\n")}
                  onChange={(e) => setTask(it.key, { guidelines: e.target.value.split("\n") })}
                />
              )}
            </li>
          ))}
          {taskList.length === 0 && <li className="text-muted-foreground p-3 text-sm">Tick a fixture to see its tasks.</li>}
        </ul>
      </fieldset>

      <DialogFooter>
        {missingDates > 0 && <span className="text-destructive mr-auto self-center text-sm">{missingDates} task{missingDates === 1 ? " needs" : "s need"} a date.</span>}
        <Button type="submit" disabled={missingDates > 0 || !name.trim()}>
          Save package
        </Button>
      </DialogFooter>
    </form>
  );
}
