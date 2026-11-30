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
import { KIT_SLOTS, TYPE_INFO } from "@/lib/rules";
export { canEditPackage } from "@/lib/rules";
import type { DeadlineKey, DeliverableType, KitSlot, PackageItem, PackageTemplate } from "@/lib/types";

export const DEADLINE_LABEL: Record<DeadlineKey, string> = {
  print: "Brand files and print",
  proof: "Proof approvals",
  speaker_profile: "Speaker profiles",
  pop: "POP requests",
  digital: "Loops and demo setup",
  deck: "Presentations",
  pop_delivery: "POP delivery (after the show)",
};

const SPONSOR_TYPES: DeliverableType[] = ["brand_kit", "demo_content", "video_loop", "artwork", "proof", "brand_guidelines", "logo_full", "logo_knockout"];
const SPEAKER_TYPES: DeliverableType[] = ["profile", "deck", "brand_kit", "headshot", "logo_full", "logo_knockout"];
const DEFAULT_SLOTS: Partial<Record<DeliverableType, KitSlot[]>> = {
  brand_kit: ["logo_full", "logo_knockout", "guidelines"],
  profile: ["headshot", "logo_full", "logo_knockout"],
};
const hasSlots = (t: DeliverableType) => t === "brand_kit" || t === "profile";

function defaultItem(kind: PackageTemplate["kind"]): PackageItem {
  return kind === "sponsor" ? { type: "video_loop", label: "", deadline: "digital" } : { type: "deck", label: "", deadline: "deck", per: "session" };
}

export function PackageEditor({ open, onOpenChange, initial, kind }: { open: boolean; onOpenChange: (v: boolean) => void; initial?: PackageTemplate; kind: PackageTemplate["kind"] }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{initial ? `Edit ${initial.name}` : `New ${kind} package`}</DialogTitle>
          <DialogDescription>
            {kind === "sponsor"
              ? "What the sponsor gets, and their tasks. Sponsors already on this package get any new tasks. Removing an item leaves it in place for them."
              : "What a speaker gets at this location, and their tasks. Existing sessions get any new tasks. Removing an item leaves it in place for them."}
          </DialogDescription>
        </DialogHeader>
        <PackageForm initial={initial} kind={kind} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PackageForm({ initial, kind, onDone }: { initial?: PackageTemplate; kind: PackageTemplate["kind"]; onDone: () => void }) {
  const { state, savePackage } = useStore();
  const activities = state.activities.filter((a) => a.usedBy.includes(kind === "sponsor" ? "Sponsors" : "Speakers"));
  const [name, setName] = React.useState(initial?.name ?? "");
  const [activityId, setActivityId] = React.useState(initial?.activityId ?? activities[0]?.id ?? "");
  const [particulars, setParticulars] = React.useState((initial?.particulars ?? []).join("\n"));
  const [items, setItems] = React.useState<PackageItem[]>(initial?.deliverables ?? [defaultItem(kind)]);
  const types = kind === "sponsor" ? SPONSOR_TYPES : SPEAKER_TYPES;
  const clash = kind === "speaker" && state.packages.some((p) => p.kind === "speaker" && p.activityId === activityId && p.id !== initial?.id);

  const setItem = (i: number, patch: Partial<PackageItem>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        savePackage({
          id: initial?.id ?? `pk_${Math.random().toString(36).slice(2, 8)}`,
          kind,
          activityId,
          name: name.trim(),
          particulars: particulars
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean),
          deliverables: items
            .filter((it) => it.label.trim())
            .map((it) => ({
              ...it,
              label: it.label.trim(),
              slots: hasSlots(it.type) ? (it.slots?.length ? it.slots : DEFAULT_SLOTS[it.type]) : undefined,
              guidelines: it.guidelines?.map((g) => g.trim()).filter(Boolean).length ? it.guidelines.map((g) => g.trim()).filter(Boolean) : undefined,
              formats: it.formats?.filter(Boolean).length ? it.formats.filter(Boolean) : undefined,
            })),
        });
        onDone();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pk-name">Package name</Label>
          <Input id="pk-name" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="pk-activity">Location</Label>
          <NativeSelect id="pk-activity" value={activityId} onChange={(e) => setActivityId(e.target.value)} disabled={!!initial}>
            {activities.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </NativeSelect>
          {clash && <p className="text-destructive text-xs">This location already has a speaker package. Edit that one instead.</p>}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pk-particulars">What&apos;s included, one per line</Label>
        <Textarea id="pk-particulars" rows={4} value={particulars} onChange={(e) => setParticulars(e.target.value)} />
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{kind === "sponsor" ? "Sponsor tasks" : "Speaker tasks"}</legend>
        <div className="space-y-2">
          {items.map((it, i) => (
            <div key={i} className="space-y-2 rounded-md border p-3">
              <div className="grid gap-2 sm:grid-cols-[1fr_11rem_11rem_auto]">
                <Input aria-label="Item name" placeholder="Item name, as the participant sees it" value={it.label} onChange={(e) => setItem(i, { label: e.target.value })} />
                <NativeSelect aria-label="Type" value={it.type} onChange={(e) => setItem(i, { type: e.target.value as DeliverableType })}>
                  {types.map((t) => (
                    <option key={t} value={t}>
                      {TYPE_INFO[t].label}
                    </option>
                  ))}
                </NativeSelect>
                <NativeSelect aria-label="Due" value={it.deadline} onChange={(e) => setItem(i, { deadline: e.target.value as DeadlineKey })}>
                  {(Object.keys(DEADLINE_LABEL) as DeadlineKey[]).map((k) => (
                    <option key={k} value={k}>
                      Due: {DEADLINE_LABEL[k]}
                    </option>
                  ))}
                </NativeSelect>
                <Button type="button" variant="ghost" size="icon" aria-label="Remove item" onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}>
                  <Trash2Icon />
                </Button>
              </div>
              <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                {hasSlots(it.type) &&
                  (Object.keys(KIT_SLOTS) as KitSlot[]).map((sl) => (
                    <label key={sl} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={(it.slots ?? DEFAULT_SLOTS[it.type] ?? []).includes(sl)}
                        onChange={(e) => {
                          const cur = it.slots ?? DEFAULT_SLOTS[it.type] ?? [];
                          setItem(i, { slots: e.target.checked ? [...cur, sl] : cur.filter((x) => x !== sl) });
                        }}
                      />
                      {KIT_SLOTS[sl].label}
                    </label>
                  ))}
                {kind === "speaker" && (
                  <>
                    <NativeSelect aria-label="Owed by" className="h-7 w-44 text-xs" value={it.per ?? "speaker"} onChange={(e) => setItem(i, { per: e.target.value as PackageItem["per"] })}>
                      <option value="speaker">Each speaker</option>
                      <option value="session">Once per session</option>
                    </NativeSelect>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={!!it.externalOnly} onChange={(e) => setItem(i, { externalOnly: e.target.checked })} />
                      Skip for DDN speakers
                    </label>
                  </>
                )}
                {TYPE_INFO[it.type].formats.length > 0 && !hasSlots(it.type) && (
                  <label className="flex items-center gap-1.5">
                    Formats
                    <Input
                      className="h-7 w-44 text-xs"
                      placeholder={TYPE_INFO[it.type].formats.join(", ")}
                      value={(it.formats ?? []).join(", ")}
                      onChange={(e) => setItem(i, { formats: e.target.value.split(",").map((x) => x.trim().toLowerCase().replace(/^\./, "")) })}
                    />
                  </label>
                )}
              </div>
              <Textarea
                aria-label="Guidelines for this task"
                rows={2}
                className="text-xs"
                placeholder="Guidelines for this task, one per line. Shown on the task."
                value={(it.guidelines ?? []).join("\n")}
                onChange={(e) => setItem(i, { guidelines: e.target.value.split("\n") })}
              />
            </div>
          ))}
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setItems((xs) => [...xs, defaultItem(kind)])}>
          <PlusIcon /> Add item
        </Button>
      </fieldset>

      <DialogFooter>
        <Button type="submit" disabled={!name.trim() || clash}>
          Save package
        </Button>
      </DialogFooter>
    </form>
  );
}
