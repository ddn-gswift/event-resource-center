"use client";

import * as React from "react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AdminType, Participant, Role, SpeakerGroup } from "@/lib/types";

export const ROLE_LABEL: Record<Role, string> = { speaker: "Speaker", sponsor_contact: "Sponsor contact", admin: "Admin" };
export const ADMIN_TYPE_LABEL: Record<AdminType, string> = { all: "Sponsors and speakers", sponsors: "Sponsor admin", speakers: "Speaker admin" };
/** Speaker type, as shown in lists. */
export const SPEAKER_TYPE: Record<SpeakerGroup, string> = { partner: "Partner", customer: "Customer", ddn: "DDN" };
export const GROUP_LABEL: Record<SpeakerGroup, string> = { partner: "Partner speaker", customer: "Customer speaker", ddn: "DDN speaker" };

function linkUrl(token: string) {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${window.location.origin}${base}/auth/?token=${token}`;
}

export function CopyLink({ token }: { token: string }) {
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

export function AddPerson({ open, onOpenChange, defaultRole = "speaker" }: { open: boolean; onOpenChange: (v: boolean) => void; defaultRole?: Role }) {
  const store = useStore();
  const empty = { name: "", title: "", company: "", email: "", role: defaultRole, group: "partner" as SpeakerGroup, adminType: "sponsors" as AdminType };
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
                ? "Next: add them to a session on the Speakers page. That creates their deliverables."
                : result.p.role === "sponsor_contact"
                  ? "Next: add them to a sponsorship from the sponsor's page. That creates their deliverables."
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
                adminType: f.role === "admin" ? f.adminType : undefined,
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
              {f.role === "admin" && (
                <div className="space-y-1.5">
                  <Label htmlFor="adminType">Admin type</Label>
                  <NativeSelect id="adminType" value={f.adminType} onChange={(e) => setF({ ...f, adminType: e.target.value as AdminType })}>
                    {(Object.keys(ADMIN_TYPE_LABEL) as AdminType[]).map((t) => (
                      <option key={t} value={t}>
                        {ADMIN_TYPE_LABEL[t]}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              )}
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

