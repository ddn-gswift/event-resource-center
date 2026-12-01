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

export function linkUrl(token: string) {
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

export function AddPerson({ open, onOpenChange, defaultRole = "speaker", editing }: { open: boolean; onOpenChange: (v: boolean) => void; defaultRole?: Role; editing?: Participant }) {
  const store = useStore();
  const { state } = store;
  const empty = {
    name: editing?.name ?? "",
    title: editing?.title ?? "",
    company: editing?.company ?? "",
    email: editing?.email ?? "",
    phone: editing?.phone ?? "",
    role: editing?.role ?? defaultRole,
    group: editing?.group ?? ("partner" as SpeakerGroup),
    adminType: editing?.adminType ?? ("sponsors" as AdminType),
    liaisonId: editing?.liaisonId ?? "",
  };
  const [f, setF] = React.useState(empty);
  const [result, setResult] = React.useState<{ p: Participant; token: string } | null>(null);
  const [error, setError] = React.useState("");
  const admins = state.participants.filter((p) => p.role === "admin" && p.id !== editing?.id);
  const defaultLiaison = admins.find((a) => a.owns === f.group);

  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) {
      setF(empty);
      setResult(null);
      setError("");
    }
  };
  const values = () => ({
    name: f.name.trim(),
    title: f.title.trim(),
    company: f.company.trim(),
    email: f.email.trim(),
    phone: f.phone.trim() || undefined,
    role: f.role,
    group: f.role === "speaker" ? f.group : undefined,
    adminType: f.role === "admin" ? f.adminType : undefined,
    liaisonId: f.role === "speaker" && f.liaisonId ? f.liaisonId : undefined,
  });

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? `Edit ${editing.name}` : "Add participant"}</DialogTitle>
          <DialogDescription>
            {editing ? "Changes show everywhere they appear. Removing someone takes them off their sessions and sponsorships." : "They get an invite email carrying their sign-in link. No password, no account to create."}
          </DialogDescription>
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
                ? "Next: add them to a session on the Agenda. That creates their tasks."
                : result.p.role === "sponsor_contact"
                  ? "Next: add them to a sponsorship from the Agenda or the sponsor's page. That creates their tasks."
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
              if (editing) {
                const r = store.updateParticipant(editing.id, values());
                if (r.error) setError(r.error);
                else close(false);
                return;
              }
              const r = store.addParticipant(values());
              if ("error" in r) setError(r.error);
              else setResult({ p: r.participant, token: r.token });
            }}
          >
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="name">Name</Label>
                <Input id="name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="title">Title</Label>
                <Input id="title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone (optional)</Label>
                <Input id="phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="company">Company</Label>
                <Input id="company" required value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="role">Role</Label>
                <NativeSelect id="role" value={f.role} disabled={!!editing} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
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
                <>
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
                  <div className="space-y-1.5">
                    <Label htmlFor="liaison">DDN liaison</Label>
                    <NativeSelect id="liaison" value={f.liaisonId} onChange={(e) => setF({ ...f, liaisonId: e.target.value })}>
                      <option value="">{defaultLiaison ? `${defaultLiaison.name} (default for this group)` : "No liaison"}</option>
                      {admins.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                </>
              )}
            </div>
            {f.role === "sponsor_contact" && <p className="text-muted-foreground text-xs">A sponsor&apos;s DDN liaison is set on the sponsor&apos;s page, for all their contacts.</p>}
            {error && <p className="text-destructive text-sm">{error}</p>}
            <DialogFooter className={editing ? "sm:justify-between" : undefined}>
              {editing && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => {
                    if (!confirm(`Remove ${editing.name}? They come off their sessions and sponsorships, and lose access.`)) return;
                    const why = store.removeParticipant(editing.id);
                    if (why) setError(why);
                    else close(false);
                  }}
                >
                  Remove
                </Button>
              )}
              <Button type="submit">{editing ? "Save changes" : "Add and send invite"}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
