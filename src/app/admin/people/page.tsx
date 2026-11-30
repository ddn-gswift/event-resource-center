"use client";

import * as React from "react";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { deliverablesFor, useStore } from "@/lib/store";
import { PageHeader, RequireRole } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { isOverdue, nextMove } from "@/lib/rules";
import type { Participant, Role, SpeakerGroup } from "@/lib/types";

const ROLE_LABEL: Record<Role, string> = { speaker: "Speaker", sponsor_contact: "Sponsor contact", admin: "Admin" };
const GROUP_LABEL: Record<SpeakerGroup, string> = { partner: "Partner (Yvonne)", ddn: "DDNer (Selma)", customer: "Customer (Katie)" };

function linkUrl(token: string) {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${window.location.origin}${base}/auth/?token=${token}`;
}

function CopyLink({ token }: { token: string }) {
  const [copied, setCopied] = React.useState(false);
  const url = linkUrl(token);
  return (
    <div className="flex gap-2">
      <Input readOnly value={url} className="font-mono text-xs" onFocus={(e) => e.target.select()} />
      <Button
        type="button"
        variant="outline"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            /* clipboard blocked; the field is selectable */
          }
        }}
      >
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}

function AddPerson({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const store = useStore();
  const empty = { name: "", title: "", company: "", email: "", role: "speaker" as Role, group: "partner" as SpeakerGroup };
  const [f, setF] = React.useState(empty);
  const [result, setResult] = React.useState<{ p: Participant; token: string } | null>(null);
  const [error, setError] = React.useState("");

  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) {
      setF(empty);
      setResult(null);
      setError("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add participant</DialogTitle>
          <DialogDescription>They get an invite email carrying their sign-in link. No password, no account to create.</DialogDescription>
        </DialogHeader>
        {result ? (
          <div className="space-y-3">
            <Alert>
              <AlertTitle>{result.p.name} added</AlertTitle>
              <AlertDescription>Email isn&apos;t connected in this proof of concept. This is the link the invite would carry:</AlertDescription>
            </Alert>
            <CopyLink token={result.token} />
            <p className="text-muted-foreground text-xs">
              {result.p.role === "speaker"
                ? "Next: add them to a session on the Schedule page. That creates their deliverables."
                : result.p.role === "sponsor_contact"
                  ? "Next: add them to a sponsorship on the Sponsors page. That creates their deliverables."
                  : ""}
            </p>
            <DialogFooter>
              <Button onClick={() => close(false)}>Done</Button>
            </DialogFooter>
          </div>
        ) : (
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const r = store.addParticipant({
                name: f.name.trim(),
                title: f.title.trim(),
                company: f.company.trim(),
                email: f.email.trim(),
                role: f.role,
                group: f.role === "speaker" ? f.group : undefined,
              });
              if ("error" in r) setError(r.error);
              else setResult({ p: r.participant, token: r.token });
            }}
          >
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="title">Title</Label>
                <Input id="title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="company">Company</Label>
                <Input id="company" required value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role">Role</Label>
                <NativeSelect id="role" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
                  {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              {f.role === "speaker" && (
                <div className="space-y-1.5">
                  <Label htmlFor="group">Speaker group</Label>
                  <NativeSelect id="group" value={f.group} onChange={(e) => setF({ ...f, group: e.target.value as SpeakerGroup })}>
                    {(Object.keys(GROUP_LABEL) as SpeakerGroup[]).map((g) => (
                      <option key={g} value={g}>
                        {GROUP_LABEL[g]}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              )}
            </div>
            {error && <p className="text-destructive text-sm">{error}</p>}
            <DialogFooter>
              <Button type="submit">Add and send invite</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function People() {
  const store = useStore();
  const { state } = store;
  const [adding, setAdding] = React.useState(false);
  const [linkFor, setLinkFor] = React.useState<{ name: string; token: string } | null>(null);
  const order: Role[] = ["speaker", "sponsor_contact", "admin"];
  const people = [...state.participants].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role) || a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader
        title="People"
        description="Speakers, sponsor contacts and admins. Each person sees only their own sessions, packages and deliverables."
        actions={
          <Button onClick={() => setAdding(true)}>
            <PlusIcon /> Add participant
          </Button>
        }
      />
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Name</TableHead>
              <TableHead>Company</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Open items</TableHead>
              <TableHead className="pr-4" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((p) => {
              const items = p.role === "admin" ? [] : deliverablesFor(state, p);
              const open = items.filter((d) => nextMove(d) === "participant").length;
              const overdue = items.filter((d) => isOverdue(d)).length;
              return (
                <TableRow key={p.id}>
                  <TableCell className="pl-4">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-muted-foreground text-xs">{p.title}</div>
                  </TableCell>
                  <TableCell>{p.company}</TableCell>
                  <TableCell>
                    {ROLE_LABEL[p.role]}
                    {p.group && <span className="text-muted-foreground block text-xs">{GROUP_LABEL[p.group]}</span>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.email}</TableCell>
                  <TableCell>
                    {p.role === "admin" ? (
                      <span className="text-muted-foreground">-</span>
                    ) : (
                      <>
                        {open}
                        {overdue > 0 && <span className="text-destructive ml-1 text-xs">({overdue} overdue)</span>}
                      </>
                    )}
                  </TableCell>
                  <TableCell className="pr-4 text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => setLinkFor({ name: p.name, token: store.createLink(p.id) })}>
                        Sign-in link
                      </Button>
                      {p.role !== "admin" && (
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/portal/?as=${p.id}`}>Preview</Link>
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
      <AddPerson open={adding} onOpenChange={setAdding} />
      <Dialog open={!!linkFor} onOpenChange={(v) => !v && setLinkFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign-in link for {linkFor?.name}</DialogTitle>
            <DialogDescription>A fresh link, as the sign-in email would carry. In the live version this sends by email instead.</DialogDescription>
          </DialogHeader>
          {linkFor && <CopyLink token={linkFor.token} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function PeoplePage() {
  return (
    <RequireRole role="admin">
      <People />
    </RequireRole>
  );
}
