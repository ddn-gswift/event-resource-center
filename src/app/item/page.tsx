"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircleIcon, CheckCircle2Icon, FileIcon, LinkIcon, LockIcon } from "lucide-react";
import { deliverablesFor, ownerLabel, personName, useStore } from "@/lib/store";
import { RequireRole } from "@/components/app-shell";
import { DueText, StatusBadge } from "@/components/status";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  checkFile,
  checkLink,
  describeContent,
  formatDateTime,
  isDone,
  isLocked,
  nextMove,
  REVIEW_STATUSES,
  STATUS_LABEL,
  TYPE_INFO,
} from "@/lib/rules";
import type { Deliverable, Participant, Status, SubmissionContent } from "@/lib/types";

// ---------- Participant inputs ----------

function FileDrop({ d, onAccepted, label = "Choose file" }: { d: Deliverable; onAccepted: (c: SubmissionContent) => void; label?: string }) {
  const { logEvent } = useStore();
  const [errors, setErrors] = React.useState<string[]>([]);
  const [checking, setChecking] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const formats = (d.formats?.length ? d.formats : TYPE_INFO[d.type].formats).map((f) => "." + f).join(",");

  const onFile = async (file?: File) => {
    if (!file) return;
    setChecking(true);
    setErrors([]);
    const r = await checkFile(d, file);
    setChecking(false);
    if (inputRef.current) inputRef.current.value = "";
    if (!r.ok) {
      setErrors(r.errors);
      logEvent("Upload bounced by QC", d.id, `${file.name}: ${r.errors.join(" ")}`);
      return;
    }
    onAccepted(r.meta);
  };

  return (
    <div className="space-y-3">
      <label
        className="hover:bg-muted/50 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-8 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onFile(e.dataTransfer.files?.[0]);
        }}
      >
        <FileIcon className="text-muted-foreground size-6" />
        <span className="text-sm font-medium">{checking ? "Checking file…" : label}</span>
        <span className="text-muted-foreground text-xs">Drop a file here or click. Accepted: {formats.replace(/,/g, ", ")}</span>
        <input ref={inputRef} type="file" accept={formats} className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {errors.length > 0 && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>That file didn&apos;t pass the checks</AlertTitle>
          <AlertDescription>
            <ul className="list-disc pl-4">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

function LinkForm({ onAccepted }: { onAccepted: (c: SubmissionContent) => void }) {
  const [url, setUrl] = React.useState("");
  const [err, setErr] = React.useState<string | null>(null);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        const problem = checkLink(url);
        setErr(problem);
        if (!problem) {
          onAccepted({ kind: "link", url: url.trim() });
          setUrl("");
        }
      }}
    >
      <Label htmlFor="link">Link (Suite, Box, Drive, Dropbox, SharePoint)</Label>
      <div className="flex gap-2">
        <Input id="link" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
        <Button type="submit">Submit link</Button>
      </div>
      <p className="text-muted-foreground text-xs">Make sure the link is shared so anyone at DDN can open it.</p>
      {err && <p className="text-destructive text-sm">{err}</p>}
    </form>
  );
}

const PROFILE_FIELDS = ["Preferred name", "Title", "Company"];
const POP_FIELDS = [
  { key: "Proof of performance needed", hint: "In your words: what do you need to show your team after the show?", long: true },
  { key: "Placements to capture", hint: "For example: logo on the demo panel, station staffed with visitors, loop running on the column.", long: true },
  { key: "Booth staff names", hint: "Demo zone sponsors: who is staffing the station, and when.", long: true },
  { key: "Who receives the POP report", hint: "Name and email.", long: false },
];

function FormInput({ d, viewer, onAccepted }: { d: Deliverable; viewer: Participant; onAccepted: (c: SubmissionContent) => void }) {
  const last = [...d.submissions].reverse().find((s) => s.content.kind === "form");
  const prev = last?.content.kind === "form" ? last.content.fields : {};
  const initial: Record<string, string> =
    d.type === "profile"
      ? { "Preferred name": prev["Preferred name"] ?? viewer.name, Title: prev.Title ?? viewer.title, Company: prev.Company ?? viewer.company }
      : Object.fromEntries(POP_FIELDS.map((f) => [f.key, prev[f.key] ?? ""]));
  const [fields, setFields] = React.useState(initial);
  const defs = d.type === "profile" ? PROFILE_FIELDS.map((k) => ({ key: k, hint: "", long: false })) : POP_FIELDS;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        onAccepted({ kind: "form", fields });
      }}
    >
      {defs.map((f) => (
        <div key={f.key} className="space-y-1.5">
          <Label htmlFor={f.key}>{f.key}</Label>
          {f.long ? (
            <Textarea id={f.key} value={fields[f.key]} onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })} />
          ) : (
            <Input id={f.key} value={fields[f.key]} required={d.type === "profile"} onChange={(e) => setFields({ ...fields, [f.key]: e.target.value })} />
          )}
          {f.hint && <p className="text-muted-foreground text-xs">{f.hint}</p>}
        </div>
      ))}
      <Button type="submit">{last ? "Update" : "Submit"}</Button>
    </form>
  );
}

// ---------- Main ----------

function ItemView() {
  const store = useStore();
  const { state, me } = store;
  const id = useSearchParams().get("id");
  const d = state.deliverables.find((x) => x.id === id);
  const [justSent, setJustSent] = React.useState<string | null>(null);

  if (!me) return null;
  if (!d) return <p className="text-muted-foreground">That item doesn&apos;t exist. <Link className="underline" href="/">Go back</Link></p>;

  const isAdmin = me.role === "admin";
  if (!isAdmin && !deliverablesFor(state, me).some((x) => x.id === d.id)) {
    return <p className="text-muted-foreground">You don&apos;t have access to this item.</p>;
  }

  const info = TYPE_INFO[d.type];
  const owner = ownerLabel(state, d);
  const locked = isLocked(d);
  const lastProof = [...d.submissions].reverse().find((s) => s.isProof);
  const lastSubmission = [...d.submissions].reverse().find((s) => !s.isProof);
  const sponsorship = d.ownerType === "sponsorship" ? state.sponsorships.find((s) => s.id === d.ownerId) : null;
  const backHref = !isAdmin
    ? "/portal/"
    : sponsorship
      ? `/admin/sponsor/?s=${encodeURIComponent(sponsorship.sponsor)}`
      : `/admin/speakers/#${d.ownerId}`;
  const backLabel = !isAdmin ? "Back" : sponsorship ? sponsorship.sponsor : "Speakers";
  const session = d.ownerType === "session" ? state.sessions.find((s) => s.id === d.ownerId) : null;
  const activity = state.activities.find((a) => a.id === (session?.activityId ?? state.sponsorships.find((s) => s.id === d.ownerId)?.activityId));

  const submit = (c: SubmissionContent) => {
    store.submit(d.id, c);
    setJustSent(c.kind === "form" ? "Saved. Thanks." : "Received. It's with DDN for review.");
  };

  const canSubmit = !isAdmin && info.input !== "proof" && !locked;

  return (
    <div className="space-y-6">
      <div>
        <Link href={backHref} className="text-muted-foreground text-sm hover:underline">
          ← {backLabel}
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{d.label}</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              {owner.who} · {owner.what} · {owner.activity}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <StatusBadge d={d} />
            <DueText d={d} />
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* Reviewer comments sit beside the status, where the participant looks first. */}
          {d.comments.length > 0 && (
            <Card className={d.status === "changes_requested" ? "border-amber-300" : ""}>
              <CardHeader>
                <CardTitle className="text-base">Comments</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[...d.comments].reverse().map((c) => (
                  <div key={c.id} className="text-sm">
                    <p>{c.text}</p>
                    <p className="text-muted-foreground mt-0.5 text-xs">
                      {personName(state, c.by)} · {formatDateTime(c.at)}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{info.input === "proof" ? (isAdmin ? "Proof" : "Proof to approve") : isAdmin ? "Submission" : nextMove(d) === "participant" ? "What to send" : "Your submission"}</CardTitle>
              <CardDescription>{info.rules}{d.formats?.length ? ` Accepted here: ${d.formats.map((f) => f.toUpperCase()).join(" or ")}.` : ""}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {justSent && (
                <Alert>
                  <CheckCircle2Icon />
                  <AlertTitle>{justSent}</AlertTitle>
                </Alert>
              )}

              {lastSubmission && (
                <div className="flex items-start gap-2 rounded-md border p-3 text-sm">
                  {lastSubmission.content.kind === "link" ? <LinkIcon className="mt-0.5 size-4 shrink-0" /> : <FileIcon className="mt-0.5 size-4 shrink-0" />}
                  <div className="min-w-0">
                    <p className="break-all">{describeContent(lastSubmission.content)}</p>
                    <p className="text-muted-foreground text-xs">
                      {personName(state, lastSubmission.by)} · {formatDateTime(lastSubmission.at)}
                    </p>
                  </div>
                </div>
              )}

              {/* Proof flow */}
              {info.input === "proof" && (
                <ProofBlock d={d} isAdmin={isAdmin} lastProofText={lastProof ? describeContent(lastProof.content) : null} lastProofAt={lastProof?.at} />
              )}

              {!isAdmin && locked && info.input !== "proof" && (
                <Alert>
                  <LockIcon />
                  <AlertTitle>Uploads are locked</AlertTitle>
                  <AlertDescription>The due date has passed. Contact your DDN owner to reopen this item.</AlertDescription>
                </Alert>
              )}

              {canSubmit && info.input === "file" && (
                <>
                  {lastSubmission && isDone(d) && <p className="text-muted-foreground text-sm">Already approved. Uploading again sends it back for review.</p>}
                  <FileDrop d={d} onAccepted={submit} label={lastSubmission ? "Replace file" : "Choose file"} />
                </>
              )}
              {canSubmit && info.input === "file_or_link" && (
                <Tabs defaultValue="file">
                  <TabsList>
                    <TabsTrigger value="file">Upload</TabsTrigger>
                    <TabsTrigger value="link">Link</TabsTrigger>
                  </TabsList>
                  <TabsContent value="file" className="pt-2">
                    <FileDrop d={d} onAccepted={submit} label={lastSubmission ? "Replace file" : "Choose file"} />
                  </TabsContent>
                  <TabsContent value="link" className="pt-2">
                    <LinkForm onAccepted={submit} />
                  </TabsContent>
                </Tabs>
              )}
              {canSubmit && info.input === "form" && <FormInput d={d} viewer={me} onAccepted={submit} />}

              {isAdmin && !lastSubmission && info.input !== "proof" && <p className="text-muted-foreground text-sm">Nothing submitted yet.</p>}
            </CardContent>
          </Card>

          {activity && !isAdmin && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{activity.name} guidelines</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="text-muted-foreground list-disc space-y-1 pl-5 text-sm">
                  {activity.guidelines.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {isAdmin && <ReviewPanel key={d.id + d.status} d={d} />}
          <HistoryCard d={d} />
        </div>
      </div>
    </div>
  );
}

function ProofBlock({ d, isAdmin, lastProofText, lastProofAt }: { d: Deliverable; isAdmin: boolean; lastProofText: string | null; lastProofAt?: string }) {
  const store = useStore();
  const [comment, setComment] = React.useState("");
  const [asking, setAsking] = React.useState(false);

  return (
    <div className="space-y-4">
      {lastProofText ? (
        <div className="rounded-md border p-3 text-sm">
          <p className="text-muted-foreground mb-1 text-xs font-medium uppercase">Latest proof</p>
          <p className="break-all">{lastProofText}</p>
          {lastProofAt && <p className="text-muted-foreground text-xs">Posted {formatDateTime(lastProofAt)}</p>}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">DDN hasn&apos;t posted a proof yet.</p>
      )}

      {!isAdmin && d.status === "proof_ready" && !asking && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => store.setStatus(d.id, "approved", "Approved by sponsor.")}>Approve proof</Button>
          <Button variant="outline" onClick={() => setAsking(true)}>
            Request changes
          </Button>
        </div>
      )}
      {!isAdmin && asking && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            store.setStatus(d.id, "changes_requested", comment);
            setAsking(false);
            setComment("");
          }}
        >
          <Label htmlFor="changes">What needs to change?</Label>
          <Textarea id="changes" required value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="flex gap-2">
            <Button type="submit">Send changes</Button>
            <Button type="button" variant="ghost" onClick={() => setAsking(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {isAdmin && (
        <div className="space-y-2">
          <p className="text-sm font-medium">{lastProofText ? "Post a revised proof" : "Post proof for approval"}</p>
          <Tabs defaultValue="file">
            <TabsList>
              <TabsTrigger value="file">Upload</TabsTrigger>
              <TabsTrigger value="link">Link</TabsTrigger>
            </TabsList>
            <TabsContent value="file" className="pt-2">
              <FileDrop d={d} onAccepted={(c) => store.postProof(d.id, c)} label="Choose proof file" />
            </TabsContent>
            <TabsContent value="link" className="pt-2">
              <LinkForm onAccepted={(c) => store.postProof(d.id, c)} />
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}

function ReviewPanel({ d }: { d: Deliverable }) {
  const store = useStore();
  const { state } = store;
  const isProof = d.type === "proof";
  const [status, setStatus] = React.useState<Status>(isProof ? d.status : REVIEW_STATUSES.includes(d.status) ? d.status : "in_review");
  const [comment, setComment] = React.useState("");
  const [due, setDue] = React.useState(d.dueDate);
  const [saved, setSaved] = React.useState(false);
  const options: Status[] = isProof ? ["proof_ready", "approved", "changes_requested"] : REVIEW_STATUSES;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Review</CardTitle>
        <CardDescription>Reviewer: {personName(state, d.reviewerId) || "Unassigned"}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            store.setStatus(d.id, status, comment.trim() || undefined);
            setComment("");
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="status">Status</Label>
            <NativeSelect id="status" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
              {options.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="comment">Comment for the participant</Label>
            <Textarea
              id="comment"
              value={comment}
              required={status === "changes_requested"}
              placeholder={status === "changes_requested" ? "Required: what needs to change" : "Optional"}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full">
            {saved ? "Saved" : "Save review"}
          </Button>
        </form>

        <div className="space-y-1.5 border-t pt-4">
          <Label htmlFor="due">Due date</Label>
          <div className="flex gap-2">
            <Input id="due" type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            <Button variant="outline" disabled={due === d.dueDate} onClick={() => store.setDueDate(d.id, due)}>
              Set
            </Button>
          </div>
        </div>

        {isLocked(d) && (
          <div className="border-t pt-4">
            <p className="text-muted-foreground mb-2 text-sm">Past due and locked for the participant.</p>
            <Button variant="outline" className="w-full" onClick={() => store.reopen(d.id)}>
              Reopen upload
            </Button>
          </div>
        )}
        {d.reopened && <p className="text-muted-foreground text-xs">Reopened past the due date.</p>}
      </CardContent>
    </Card>
  );
}

function HistoryCard({ d }: { d: Deliverable }) {
  const { state } = useStore();
  const entries = state.log.filter((l) => l.deliverableId === d.id).slice().reverse();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">History</CardTitle>
      </CardHeader>
      <CardContent>
        {entries.length === 0 ? (
          <p className="text-muted-foreground text-sm">No activity yet.</p>
        ) : (
          <ol className="space-y-3">
            {entries.map((l) => (
              <li key={l.id} className="text-sm">
                <p>
                  <span className="font-medium">{personName(state, l.by)}</span> {l.action.charAt(0).toLowerCase() + l.action.slice(1)}
                </p>
                {l.detail && <p className="text-muted-foreground break-all">{l.detail}</p>}
                <p className="text-muted-foreground text-xs">{formatDateTime(l.at)}</p>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

export default function ItemPage() {
  return (
    <RequireRole>
      <React.Suspense fallback={null}>
        <ItemView />
      </React.Suspense>
    </RequireRole>
  );
}
