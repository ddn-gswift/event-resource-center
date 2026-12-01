"use client";

import * as React from "react";
import { FileImageIcon, FilmIcon, HammerIcon, MonitorIcon } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { Fixture } from "@/lib/types";

const uid = () => `f_${Math.random().toString(36).slice(2, 8)}`;

type Kind = "artwork" | "loop" | "screen" | "build";
const KINDS: { key: Kind; icon: React.ElementType; title: string; body: string }[] = [
  { key: "artwork", icon: FileImageIcon, title: "They send print artwork", body: "A wall, wrap or banner. You give them a template, they send a print file back." },
  { key: "loop", icon: FilmIcon, title: "They send a video loop", body: "Screens that play their content, like the Compute Cafe TVs." },
  { key: "screen", icon: MonitorIcon, title: "They choose a screen setup", body: "A loop, their own laptop, or our Mac mini. For demo stations." },
  { key: "build", icon: HammerIcon, title: "We make it, they approve", body: "LED Column content, a pull-up, floor branding. They approve a proof." },
];

const kindOf = (f: Fixture): Kind => (f.kind === "build" ? "build" : (f.supplies ?? "loop"));

/** The tasks a sponsor gets for this fixture, so admins can see what they're setting up. */
function tasksFor(f: Fixture, kind: Kind, pieces: string[]) {
  const name = f.name || "This fixture";
  if (kind === "artwork") return [`${name}: artwork, with the template to download`];
  if (kind === "loop") return [`${name}: video loop`];
  if (kind === "screen") return [`${name}: screen setup (loop, own laptop or Mac mini)`];
  return [
    ...(f.needsContent ? [`${name}: messaging and graphics`] : []),
    pieces.length ? `${name}: proofs, one each for ${pieces.join(", ")}` : `${name}: proof`,
  ];
}

/** One fixture at a sponsor activity: what it is, who makes the content, how many can be sold, and whether it's part of something larger. */
export function FixtureEditor({ initial, activityId: startActivity, onClose }: { initial?: Fixture; activityId?: string; onClose: () => void }) {
  const { state, saveActivity } = useStore();
  const activities = state.activities.filter((a) => a.usedBy === "Sponsors");
  const [activityId, setActivityId] = React.useState(startActivity ?? state.activities.find((a) => a.fixtures.some((f) => f.id === initial?.id))?.id ?? activities[0]?.id ?? "");
  const activity = state.activities.find((a) => a.id === activityId);
  const [f, setF] = React.useState<Fixture>(initial ?? { id: uid(), name: "", kind: "supply", supplies: "artwork", quantity: 1 });
  const [kind, setKind] = React.useState<Kind>(initial ? kindOf(initial) : "artwork");
  const [guidelines, setGuidelines] = React.useState((initial?.guidelines ?? []).join("\n"));
  const [pieces, setPieces] = React.useState((initial?.proofParts ?? []).join(", "));
  const [error, setError] = React.useState("");
  const set = <K extends keyof Fixture>(k: K, v: Fixture[K]) => setF((x) => ({ ...x, [k]: v }));
  const others = activity?.fixtures.filter((x) => x.id !== f.id && x.partOf !== f.id) ?? [];
  const parts = activity?.fixtures.filter((x) => x.partOf === f.id) ?? [];
  const usedIn = state.packages.filter((p) => [...p.fixtureIds, ...(p.options ?? []).flatMap((o) => o.fixtureIds)].includes(f.id));
  const pieceList = pieces.split(",").map((x) => x.trim()).filter(Boolean);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activity) return;
    const clean: Fixture = {
      id: f.id,
      name: f.name.trim(),
      kind: kind === "build" ? "build" : "supply",
      supplies: kind === "build" ? undefined : kind,
      needsContent: kind === "build" ? !!f.needsContent : undefined,
      quantity: f.quantity,
      partOf: f.partOf || undefined,
      proofParts: kind === "build" && pieceList.length ? pieceList : undefined,
      formats: kind === "artwork" ? (f.formats ?? ["pdf", "ai", "eps"]) : f.formats,
      templates: kind === "artwork" ? f.templates : undefined,
      guidelines: guidelines.split("\n").map((g) => g.trim()).filter(Boolean),
    };
    const exists = activity.fixtures.some((x) => x.id === f.id);
    saveActivity({ ...activity, fixtures: exists ? activity.fixtures.map((x) => (x.id === f.id ? clean : x)) : [...activity.fixtures, clean] });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{initial ? `Edit ${initial.name}` : "Add a fixture"}</DialogTitle>
          <DialogDescription>A fixture is one physical thing a sponsor gets. Packages are made from fixtures.</DialogDescription>
        </DialogHeader>
        <form id="fixture-form" className="space-y-6" onSubmit={save}>
          <section className="space-y-3">
            <h3 className="text-sm font-semibold tracking-wide uppercase">1. What and where</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fx-activity">Activity</Label>
                <NativeSelect id="fx-activity" value={activityId} disabled={!!initial} onChange={(e) => setActivityId(e.target.value)}>
                  {activities.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fx-name">Name</Label>
                <Input id="fx-name" required value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="Left Wrap" />
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold tracking-wide uppercase">2. What the sponsor does</h3>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="What the sponsor does">
              {KINDS.map((k) => (
                <button
                  key={k.key}
                  type="button"
                  role="radio"
                  aria-checked={kind === k.key}
                  onClick={() => setKind(k.key)}
                  className={cn("flex gap-3 rounded-lg border p-3 text-left text-sm", kind === k.key ? "border-primary bg-secondary ring-primary ring-1" : "hover:bg-muted/50")}
                >
                  <k.icon className="text-brand mt-0.5 size-5 shrink-0" />
                  <span>
                    <span className="block font-semibold">{k.title}</span>
                    <span className="text-muted-foreground">{k.body}</span>
                  </span>
                </button>
              ))}
            </div>
            {kind === "artwork" && (
              <div className="space-y-1.5">
                <Label htmlFor="fx-template">Template</Label>
                <Input
                  id="fx-template"
                  value={f.templates?.[0]?.href ?? ""}
                  placeholder="Link to the template file"
                  onChange={(e) => set("templates", e.target.value ? [{ label: `${f.name || "Artwork"} template`, href: e.target.value }] : undefined)}
                />
              </div>
            )}
            {kind === "build" && (
              <>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={!!f.needsContent} onChange={(e) => set("needsContent", e.target.checked)} />
                  They send messaging and graphics first
                </label>
                <div className="space-y-1.5">
                  <Label htmlFor="fx-pieces">Pieces they approve one by one (optional)</Label>
                  <Input id="fx-pieces" value={pieces} onChange={(e) => setPieces(e.target.value)} placeholder="Mirrors, Coasters, Gobo" />
                </div>
              </>
            )}
            <div className="bg-sand/60 rounded-md border p-3 text-sm">
              <p className="mb-1 font-semibold">Tasks the sponsor gets</p>
              <ul className="list-disc space-y-0.5 pl-5">
                {tasksFor(f, kind, pieceList).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold tracking-wide uppercase">3. How many can be sold</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="fx-qty">Quantity</Label>
                <Input id="fx-qty" type="number" min={1} value={f.quantity} onChange={(e) => set("quantity", Math.max(1, Number(e.target.value) || 1))} />
                <p className="text-muted-foreground text-xs">Per day, when its package is sold by the day.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fx-part">Part of</Label>
                <NativeSelect id="fx-part" value={f.partOf ?? ""} disabled={parts.length > 0} onChange={(e) => set("partOf", e.target.value || undefined)}>
                  <option value="">Nothing larger</option>
                  {others.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </NativeSelect>
                <p className="text-muted-foreground text-xs">
                  {parts.length
                    ? `Made up of ${parts.map((p) => p.name).join(" and ")}. Selling this makes them unavailable.`
                    : "For a half of something larger, like the Left Wrap as part of the Full Back Wall. The whole and its parts can't be sold at the same time."}
                </p>
              </div>
            </div>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-semibold tracking-wide uppercase">4. Guidelines</h3>
            <Textarea id="fx-guidelines" aria-label="Guidelines" rows={4} value={guidelines} onChange={(e) => setGuidelines(e.target.value)} placeholder="One per line. Shown on the sponsor's task." />
          </section>
          {error && <p className="text-destructive text-sm">{error}</p>}
        </form>
        <DialogFooter className="sm:justify-between">
          {initial && activity ? (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              onClick={() => {
                if (usedIn.length) return setError(`${f.name} is in ${usedIn.map((p) => p.name).join(", ")}. Take it out of those packages first.`);
                if (!confirm(`Delete ${f.name}?`)) return;
                saveActivity({ ...activity, fixtures: activity.fixtures.filter((x) => x.id !== f.id).map((x) => (x.partOf === f.id ? { ...x, partOf: undefined } : x)) });
                onClose();
              }}
            >
              Delete fixture
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" form="fixture-form">
            Save fixture
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
