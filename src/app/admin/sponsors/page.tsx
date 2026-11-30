"use client";

import * as React from "react";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { StatusBadge } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isDone, isOverdue } from "@/lib/rules";

function AddSponsorship({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const store = useStore();
  const { state } = store;
  const [sponsor, setSponsor] = React.useState("");
  const [packageId, setPackageId] = React.useState(state.packages[0]?.id ?? "");
  const [contactIds, setContactIds] = React.useState<string[]>([]);
  const [extra, setExtra] = React.useState("");
  const pk = state.packages.find((p) => p.id === packageId);
  const contacts = state.participants.filter((p) => p.role === "sponsor_contact");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a sold sponsorship</DialogTitle>
          <DialogDescription>The package creates the deliverables and due dates. Contacts get one shared page.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            store.addSponsorship({ sponsor: sponsor.trim(), packageId, contactIds, extra: extra.trim() || undefined });
            setSponsor("");
            setContactIds([]);
            setExtra("");
            onOpenChange(false);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="sponsor">Sponsor</Label>
            <Input id="sponsor" required value={sponsor} onChange={(e) => setSponsor(e.target.value)} placeholder="Company name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pkg">Package</Label>
            <NativeSelect id="pkg" value={packageId} onChange={(e) => setPackageId(e.target.value)}>
              {state.packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({state.activities.find((a) => a.id === p.activityId)?.name})
                </option>
              ))}
            </NativeSelect>
          </div>
          {pk && (
            <div className="bg-muted/50 rounded-md p-3 text-sm">
              <p className="mb-1 font-medium">Creates</p>
              <ul className="text-muted-foreground list-disc pl-5">
                {pk.deliverables.map((d) => (
                  <li key={d.label}>{d.label}</li>
                ))}
              </ul>
            </div>
          )}
          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">Contacts</legend>
            <div className="grid max-h-36 grid-cols-2 gap-1 overflow-y-auto rounded-md border p-2">
              {contacts.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={contactIds.includes(p.id)}
                    onChange={(e) => setContactIds(e.target.checked ? [...contactIds, p.id] : contactIds.filter((x) => x !== p.id))}
                  />
                  {p.name} <span className="text-muted-foreground text-xs">{p.company}</span>
                </label>
              ))}
            </div>
            <p className="text-muted-foreground text-xs">
              New contacts are added on the <Link className="underline" href="/admin/people/">People</Link> page.
            </p>
          </fieldset>
          <div className="space-y-1.5">
            <Label htmlFor="extra">Extra particulars (optional)</Label>
            <Textarea id="extra" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="For example: Floor 2, Deco Supper Club." />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={!sponsor.trim() || contactIds.length === 0}>
              Add sponsorship
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Sponsors() {
  const { state } = useStore();
  const [adding, setAdding] = React.useState(false);
  return (
    <>
      <PageHeader
        title="Sponsors"
        description="Sold packages, what each sponsor owes, and proofs waiting on them."
        actions={
          <Button onClick={() => setAdding(true)}>
            <PlusIcon /> Add sponsorship
          </Button>
        }
      />
      <div className="grid gap-4 md:grid-cols-2">
        {state.sponsorships.map((sh) => {
          const pk = state.packages.find((p) => p.id === sh.packageId)!;
          const act = state.activities.find((a) => a.id === sh.activityId)!;
          const items = state.deliverables.filter((d) => d.ownerId === sh.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
          const done = items.filter(isDone).length;
          const overdue = items.filter((d) => isOverdue(d)).length;
          return (
            <Card key={sh.id}>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{act.name}</Badge>
                  {overdue > 0 && <Badge variant="destructive">{overdue} overdue</Badge>}
                </div>
                <CardTitle className="mt-1">{sh.sponsor}</CardTitle>
                <CardDescription>
                  {pk.name} · {done} of {items.length} approved
                  <br />
                  {sh.contactIds.map((id) => state.participants.find((p) => p.id === id)?.name).join(", ")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {items.map((d) => (
                    <li key={d.id}>
                      <Link href={`/item/?id=${d.id}`} className="hover:bg-muted/50 -mx-2 flex items-center justify-between gap-2 rounded px-2 py-1.5">
                        <span>{d.label}</span>
                        <StatusBadge d={d} />
                      </Link>
                    </li>
                  ))}
                </ul>
                <Button variant="link" className="mt-2 h-auto px-0" asChild>
                  <Link href={`/portal/?as=${sh.contactIds[0]}`}>Preview sponsor page</Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <AddSponsorship open={adding} onOpenChange={setAdding} />
    </>
  );
}

export default function SponsorsPage() {
  return (
    <RequireRole role="admin">
      <Sponsors />
    </RequireRole>
  );
}
