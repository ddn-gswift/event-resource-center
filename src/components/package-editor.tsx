"use client";

import * as React from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useStore } from "@/lib/store";
import { SPONSOR_TASKS, sponsorPackageItems } from "@/lib/generate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { daysBetween } from "@/lib/rules";
import type { PackageItem, PackageTemplate, SampleImage } from "@/lib/types";
import { SamplesEditor } from "@/components/samples";

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 8)}`;

/** A new speaker package starts with these tasks. Dates are set here, per package. */
const SPEAKER_ITEMS: PackageItem[] = [
  { key: "profile", type: "profile", label: "Speaker profile", dueDate: "", per: "speaker", slots: ["headshot", "logo_full", "logo_knockout"] },
  { key: "presentation", type: "deck", label: "Presentation", dueDate: "", per: "session" },
  { key: "pop_request", type: "pop_form", label: "POP request", dueDate: "", per: "session", pop: true },
  { key: "pop_delivery", type: "pop_report", label: "Proof of performance", dueDate: "", per: "session", pop: true },
];

const FIXED = new Set(["brand", "pop_request", "pop_delivery"]);
type Tpl = { label: string; href: string };

export function PackageEditor({ initial, kind, experienceId, onClose }: { initial?: PackageTemplate; kind: PackageTemplate["kind"]; experienceId?: string; onClose: () => void }) {
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{initial ? `Edit ${initial.name}` : `New ${kind === "sponsor" ? "sponsorship" : "session"} package`}</DialogTitle>
          <DialogDescription>What it is, how it&apos;s sold, and what the {kind === "sponsor" ? "sponsor" : "speaker"} has to do. Sponsors already on it get new tasks and new dates, unless a date was moved by hand.</DialogDescription>
        </DialogHeader>
        <PackageForm initial={initial} kind={kind} experienceId={experienceId} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function PackageForm({ initial, kind, experienceId: startActivity, onDone }: { initial?: PackageTemplate; kind: PackageTemplate["kind"]; experienceId?: string; onDone: () => void }) {
  const { state, savePackage } = useStore();
  const ev = state.events[0];
  const experiences = state.experiences.filter((a) => a.usedBy === (kind === "sponsor" ? "Sponsors" : "Speakers"));
  const [name, setName] = React.useState(initial?.name ?? "");
  const [experienceId, setActivityId] = React.useState(initial?.experienceId ?? startActivity ?? experiences[0]?.id ?? "");
  const activity = state.experiences.find((a) => a.id === experienceId);
  const [particulars, setParticulars] = React.useState((initial?.particulars ?? []).join("\n"));
  const [samples, setSamples] = React.useState<SampleImage[]>(initial?.samples ?? []);
  const [perDay, setPerDay] = React.useState(!!initial?.perDay);
  const [takes, setTakes] = React.useState<NonNullable<PackageTemplate["takes"]>>(initial?.takes ?? "pick");
  const [spaceIds, setSpaceIds] = React.useState<string[]>(initial?.spaceIds ?? []);
  // Sponsor packages: brand files and POP are added automatically. Only their own tasks are edited here.
  const [fixed, setFixed] = React.useState<PackageItem[]>(() => (kind === "sponsor" ? sponsorPackageItems(ev, [], initial?.items ?? []).filter((i) => FIXED.has(i.key)) : []));
  const [tasks, setTasks] = React.useState<PackageItem[]>(kind === "speaker" ? (initial?.items ?? SPEAKER_ITEMS) : (initial?.items ?? []).filter((i) => !FIXED.has(i.key)));
  const [adding, setAdding] = React.useState<PackageItem["type"] | "">("");

  const setTask = (key: string, patch: Partial<PackageItem>) => setTasks((t) => t.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const setFixedDate = (key: string, dueDate: string) => setFixed((t) => t.map((x) => (x.key === key ? { ...x, dueDate } : x)));
  const items = kind === "sponsor" ? sponsorPackageItems(ev, tasks, fixed) : tasks;
  const missingDates = items.filter((i) => !i.dueDate).length;
  const pickable = activity?.spaces ?? [];

  const when = (it: PackageItem) =>
    !it.dueDate ? "Set a date" : it.type === "pop_report" ? `${daysBetween(ev.endDate, it.dueDate)} days after the show` : `${daysBetween(it.dueDate, ev.startDate)} days before the show`;

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (missingDates) return;
        savePackage({
          id: initial?.id ?? uid("pk"),
          kind,
          experienceId,
          name: name.trim(),
          particulars: particulars.split("\n").map((x) => x.trim()).filter(Boolean),
          samples: samples.length ? samples : undefined,
          perDay: kind === "sponsor" && perDay ? true : undefined,
          takes: kind === "sponsor" ? takes : undefined,
          spaceIds: kind === "sponsor" && takes === "pick" ? spaceIds : undefined,
          items: items.map((i) => ({ ...i, guidelines: i.guidelines?.map((g) => g.trim()).filter(Boolean) })),
        });
        onDone();
      }}
    >
      <section className="space-y-3">
        <h3 className="text-sm font-semibold tracking-wide uppercase">1. What it is</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pk-name">Name</Label>
            <Input id="pk-name" required value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "sponsor" ? "Demo Zone Half Takeover" : "DDN Booth Theater Session"} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pk-act">Experience</Label>
            <NativeSelect
              id="pk-act"
              value={experienceId}
              disabled={!!initial}
              onChange={(e) => {
                setActivityId(e.target.value);
                setSpaceIds([]);
              }}
            >
              {experiences.map((a) => (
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
        {kind === "sponsor" && <SamplesEditor value={samples} onChange={setSamples} />}
      </section>

      {kind === "sponsor" && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold tracking-wide uppercase">2. How it&apos;s sold</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pk-sold">Sold</Label>
              <NativeSelect id="pk-sold" value={perDay ? "day" : "event"} onChange={(e) => setPerDay(e.target.value === "day")}>
                <option value="event">Once for the event</option>
                <option value="day">By the day</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pk-takes">Takes</Label>
              <NativeSelect id="pk-takes" value={takes} onChange={(e) => setTakes(e.target.value as typeof takes)}>
                <option value="pick">One space, picked when added</option>
                <option value="all">Every space at {activity?.name ?? "the experience"}</option>
                <option value="none">No space, no limit</option>
              </NativeSelect>
            </div>
          </div>
          {takes === "pick" && (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">Which spaces</legend>
              {pickable.length === 0 ? (
                <p className="text-muted-foreground text-sm">{activity?.name} has no spaces yet. Add them on the experience.</p>
              ) : (
                <div className="grid gap-1 sm:grid-cols-2">
                  {pickable.map((x) => (
                    <label key={x.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={spaceIds.includes(x.id)} onChange={(e) => setSpaceIds(e.target.checked ? [...spaceIds, x.id] : spaceIds.filter((y) => y !== x.id))} />
                      {x.name}
                      {x.count > 1 && <span className="text-muted-foreground text-xs">({x.count})</span>}
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
          )}
          <p className="text-muted-foreground text-xs">
            {takes === "all"
              ? `A ${perDay ? "day's " : ""}sale blocks every space at ${activity?.name ?? "the experience"}, so no other package there can sell ${perDay ? "that day" : ""}.`
              : takes === "pick"
                ? `The sponsor gets one of the ticked spaces. Each space is sold up to its count${perDay ? ", per day" : ""}.`
                : "Can be sold any number of times."}
          </p>
        </section>
      )}

      <section className="space-y-3">
        <h3 className="text-sm font-semibold tracking-wide uppercase">{kind === "sponsor" ? "3. Their tasks" : "2. Their tasks"}</h3>
        <ul className="space-y-3">
          {items.map((it) => {
            const auto = kind === "sponsor" && FIXED.has(it.key);
            return (
              <li key={it.key} className={auto ? "bg-sand/50 rounded-md border p-3" : "space-y-2 rounded-md border p-3"}>
                <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                  {auto ? (
                    <p className="text-sm font-medium">
                      {it.label} <span className="text-muted-foreground text-xs font-normal">{it.pop ? "Added when the sponsor needs POP" : "Every sponsor"}</span>
                    </p>
                  ) : (
                    <Input aria-label="Task name" value={it.label} onChange={(e) => setTask(it.key, { label: e.target.value })} />
                  )}
                  <Input type="date" aria-label={`${it.label} due date`} required value={it.dueDate} onChange={(e) => (auto ? setFixedDate(it.key, e.target.value) : setTask(it.key, { dueDate: e.target.value }))} />
                  {!auto && kind === "sponsor" ? (
                    <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${it.label}`} onClick={() => setTasks((t) => t.filter((x) => x.key !== it.key))}>
                      <Trash2Icon />
                    </Button>
                  ) : (
                    <span />
                  )}
                </div>
                <p className="text-muted-foreground text-xs">
                  {when(it)}
                  {kind === "speaker" && (it.per === "session" ? " · per session" : " · per speaker")}
                </p>
                {!auto && it.type !== "pop_form" && it.type !== "pop_report" && (
                  <Textarea
                    rows={2}
                    className="text-xs"
                    aria-label={`${it.label} guidelines`}
                    placeholder="Guidelines for this task, one per line"
                    value={(it.guidelines ?? []).join("\n")}
                    onChange={(e) => setTask(it.key, { guidelines: e.target.value.split("\n") })}
                  />
                )}
                {!auto && it.type === "proof" && (
                  <Input
                    className="text-xs"
                    aria-label="Pieces approved one by one"
                    placeholder="Pieces approved one by one, comma separated (optional): Mirrors, Coasters, Gobo"
                    value={(it.parts ?? []).join(", ")}
                    onChange={(e) => setTask(it.key, { parts: e.target.value ? e.target.value.split(",").map((x) => x.trimStart()) : undefined })}
                  />
                )}
                {!auto && it.type === "artwork" && <TemplateFields it={it} spaces={takes === "pick" ? pickable.filter((x) => spaceIds.includes(x.id)) : []} onChange={(patch) => setTask(it.key, patch)} />}
              </li>
            );
          })}
        </ul>
        {kind === "sponsor" && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-56 flex-1 space-y-1.5">
              <Label htmlFor="add-task">Add a task</Label>
              <NativeSelect id="add-task" value={adding} onChange={(e) => setAdding(e.target.value as typeof adding)}>
                <option value="">Choose a task type</option>
                {SPONSOR_TASKS.map((t) => (
                  <option key={t.type} value={t.type}>
                    {t.label}: {t.hint}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={!adding}
              onClick={() => {
                const t = SPONSOR_TASKS.find((x) => x.type === adding)!;
                setTasks([...tasks, { key: uid("t"), type: t.type, label: t.label, dueDate: "", formats: t.type === "artwork" ? ["pdf", "ai", "eps"] : undefined }]);
                setAdding("");
              }}
            >
              <PlusIcon /> Add
            </Button>
          </div>
        )}
      </section>

      <DialogFooter>
        {missingDates > 0 && <span className="text-destructive mr-auto self-center text-sm">{missingDates} task{missingDates === 1 ? " needs" : "s need"} a date.</span>}
        <Button type="submit" disabled={missingDates > 0 || !name.trim()}>
          Save package
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Artwork template: one for the package, and a different one for any space that needs its own (Floor 2's template). */
function TemplateFields({ it, spaces, onChange }: { it: PackageItem; spaces: { id: string; name: string }[]; onChange: (patch: Partial<PackageItem>) => void }) {
  const one = (t?: Tpl[]) => t?.[0]?.href ?? "";
  const make = (href: string, label: string): Tpl[] | undefined => (href ? [{ label, href }] : undefined);
  return (
    <div className="space-y-2">
      <div className="space-y-1">
        <Label className="text-xs" htmlFor={`${it.key}-tpl`}>
          Template
        </Label>
        <Input id={`${it.key}-tpl`} className="text-xs" placeholder="Link to the template file" value={one(it.templates)} onChange={(e) => onChange({ templates: make(e.target.value, `${it.label} template`) })} />
      </div>
      {spaces.length > 1 && (
        <details className="text-xs">
          <summary className="cursor-pointer font-medium">A different template for a space</summary>
          <div className="mt-2 space-y-2">
            {spaces.map((x) => (
              <div key={x.id} className="grid grid-cols-[9rem_1fr] items-center gap-2">
                <span>{x.name}</span>
                <Input
                  className="text-xs"
                  aria-label={`${x.name} template`}
                  placeholder="Uses the package template"
                  value={one(it.spaceTemplates?.[x.id])}
                  onChange={(e) => {
                    const next = { ...(it.spaceTemplates ?? {}) };
                    const t = make(e.target.value, `${x.name} template`);
                    if (t) next[x.id] = t;
                    else delete next[x.id];
                    onChange({ spaceTemplates: Object.keys(next).length ? next : undefined });
                  }}
                />
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
