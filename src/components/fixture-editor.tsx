"use client";

import * as React from "react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Fixture } from "@/lib/types";

const uid = () => `f_${Math.random().toString(36).slice(2, 8)}`;

/** One fixture at a sponsor activity: what it is, who makes the content, how many can be sold, and what it shares space with. */
export function FixtureEditor({ initial, activityId: startActivity, onClose }: { initial?: Fixture; activityId?: string; onClose: () => void }) {
  const { state, saveActivity } = useStore();
  const activities = state.activities.filter((a) => a.usedBy === "Sponsors");
  const [activityId, setActivityId] = React.useState(startActivity ?? state.activities.find((a) => a.fixtures.some((f) => f.id === initial?.id))?.id ?? activities[0]?.id ?? "");
  const activity = state.activities.find((a) => a.id === activityId);
  const [f, setF] = React.useState<Fixture>(initial ?? { id: uid(), name: "", kind: "build", needsContent: false, quantity: 1 });
  const [guidelines, setGuidelines] = React.useState((initial?.guidelines ?? []).join("\n"));
  const [pieces, setPieces] = React.useState((initial?.proofParts ?? []).join(", "));
  const [error, setError] = React.useState("");
  const set = <K extends keyof Fixture>(k: K, v: Fixture[K]) => setF((x) => ({ ...x, [k]: v }));
  const others = activity?.fixtures.filter((x) => x.id !== f.id) ?? [];
  const usedIn = state.packages.filter((p) => [...p.fixtureIds, ...(p.options ?? []).flatMap((o) => o.fixtureIds)].includes(f.id));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activity) return;
    const clean: Fixture = {
      ...f,
      name: f.name.trim(),
      guidelines: guidelines.split("\n").map((g) => g.trim()).filter(Boolean),
      proofParts: f.kind === "build" ? pieces.split(",").map((x) => x.trim()).filter(Boolean) : undefined,
      supplies: f.kind === "supply" ? (f.supplies ?? "loop") : undefined,
      needsContent: f.kind === "build" ? f.needsContent : undefined,
      blocks: f.blocks?.length ? f.blocks : undefined,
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
          <DialogDescription>Something physical a sponsor gets: a screen, a wall, a banner, a photo booth.</DialogDescription>
        </DialogHeader>
        <form id="fixture-form" className="space-y-5" onSubmit={save}>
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
              <Input id="fx-name" required value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="For example: LED Column" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fx-kind">Who makes the content</Label>
              <NativeSelect id="fx-kind" value={f.kind} onChange={(e) => set("kind", e.target.value as Fixture["kind"])}>
                <option value="supply">They supply</option>
                <option value="build">We build</option>
              </NativeSelect>
            </div>
            {f.kind === "supply" ? (
              <div className="space-y-1.5">
                <Label htmlFor="fx-supplies">What they send</Label>
                <NativeSelect id="fx-supplies" value={f.supplies ?? "loop"} onChange={(e) => set("supplies", e.target.value as Fixture["supplies"])}>
                  <option value="artwork">Artwork for print</option>
                  <option value="loop">Video loop</option>
                  <option value="screen">Screen: loop, own laptop or Mac mini</option>
                </NativeSelect>
              </div>
            ) : (
              <label className="flex items-center gap-2 self-end pb-2 text-sm">
                <input type="checkbox" checked={!!f.needsContent} onChange={(e) => set("needsContent", e.target.checked)} />
                Needs messaging and graphics from them
              </label>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="fx-qty">How many can be sold</Label>
              <Input id="fx-qty" type="number" min={1} value={f.quantity} onChange={(e) => set("quantity", Math.max(1, Number(e.target.value) || 1))} />
            </div>
          </div>

          {f.kind === "build" && (
            <div className="space-y-1.5">
              <Label htmlFor="fx-pieces">Pieces to proof separately (optional)</Label>
              <Input id="fx-pieces" value={pieces} onChange={(e) => setPieces(e.target.value)} placeholder="Mirrors, Coasters, Gobo" />
              <p className="text-muted-foreground text-xs">Comma separated. Each piece gets its own proof and approval.</p>
            </div>
          )}

          {f.kind === "supply" && f.supplies === "artwork" && (
            <div className="space-y-1.5">
              <Label htmlFor="fx-template">Template for the sponsor</Label>
              <Input
                id="fx-template"
                value={f.templates?.[0]?.href ?? ""}
                placeholder="Link to the template file"
                onChange={(e) => set("templates", e.target.value ? [{ label: `${f.name || "Artwork"} template`, href: e.target.value }] : undefined)}
              />
              <p className="text-muted-foreground text-xs">Each fixture has its own template, so a half wall and the full wall can have different sizes.</p>
            </div>
          )}

          {others.length > 0 && (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">Shares space with</legend>
              <p className="text-muted-foreground text-xs">Selling this makes these unavailable, and the other way round. For example, the full back wall shares space with the left and right halves.</p>
              <div className="grid gap-1 sm:grid-cols-2">
                {others.map((o) => (
                  <label key={o.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={!!f.blocks?.includes(o.id) || !!o.blocks?.includes(f.id)}
                      disabled={!!o.blocks?.includes(f.id)}
                      onChange={(e) => set("blocks", e.target.checked ? [...(f.blocks ?? []), o.id] : (f.blocks ?? []).filter((x) => x !== o.id))}
                    />
                    {o.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="fx-guidelines">Guidelines</Label>
            <Textarea id="fx-guidelines" rows={4} value={guidelines} onChange={(e) => setGuidelines(e.target.value)} placeholder="One per line. The sponsor sees these on the task." />
          </div>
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
                saveActivity({ ...activity, fixtures: activity.fixtures.filter((x) => x.id !== f.id).map((x) => ({ ...x, blocks: x.blocks?.filter((b) => b !== f.id) })) });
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
