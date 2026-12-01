"use client";
import { LiaisonContact } from "@/components/liaison";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ClockIcon, AlertCircleIcon, CheckCircle2Icon, DownloadIcon, FileIcon, LockIcon, SendIcon } from "lucide-react";
import { sponsorLiaison, speakerLiaison, deliverablesFor, ownerLabel, personName, useStore } from "@/lib/store";
import { RequireRole } from "@/components/app-shell";
import { DueText, StatusBadge } from "@/components/status";
import { FileList } from "@/components/file-list";
import { SpeakerGuidelinesButton, TaskGuidelines } from "@/components/included";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { reviewPieces, REVIEW_LABEL, describeContent, isOverdue,
  checkFile,
  checkLink,
  demoChoice,
  formatDate,
  formatDateTime,
  isDone,
  isLocked,
  isPopUnlocked,
  KIT_SLOTS,
  kitProgress,
  nextMove,
  REVIEW_STATUSES,
  STATUS_LABEL,
  TYPE_INFO,
} from "@/lib/rules";
import type { UploadReview, PartStatus, Deliverable, DeliverableType, KitSlot, Participant, Status, Submission, SubmissionContent } from "@/lib/types";

type Accept = (c: SubmissionContent, file?: File) => void;

// ---------- Inputs ----------

function FileDrop({ checkAs, formats, deliverableId, onAccepted, label = "Choose file" }: { checkAs: DeliverableType; formats?: string[]; deliverableId: string; onAccepted: Accept; label?: string }) {
  const { logEvent } = useStore();
  const [errors, setErrors] = React.useState<string[]>([]);
  const [checking, setChecking] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const accept = (formats?.length ? formats : TYPE_INFO[checkAs].formats).map((f) => "." + f).join(",");

  const onFile = async (file?: File) => {
    if (!file) return;
    setChecking(true);
    setErrors([]);
    const r = await checkFile({ type: checkAs, formats }, file);
    setChecking(false);
    if (inputRef.current) inputRef.current.value = "";
    if (!r.ok) {
      setErrors(r.errors);
      logEvent("Upload bounced by QC", deliverableId, `${file.name}: ${r.errors.join(" ")}`);
      return;
    }
    onAccepted(r.meta, file);
  };

  return (
    <div className="space-y-3">
      <label
        className="hover:bg-muted/50 flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-5 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          onFile(e.dataTransfer.files?.[0]);
        }}
      >
        <FileIcon className="text-muted-foreground size-5" />
        <span className="text-sm font-medium">{checking ? "Checking file…" : label}</span>
        <span className="text-muted-foreground text-xs">Drop a file here or click. Accepted: {accept.replace(/,/g, ", ")}</span>
        <input ref={inputRef} type="file" accept={accept} className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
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

function LinkForm({ onAccepted, label = "Link (Suite, Box, Drive, Dropbox, SharePoint)" }: { onAccepted: Accept; label?: string }) {
  const [url, setUrl] = React.useState("");
  const [err, setErr] = React.useState<string | null>(null);
  const id = React.useId();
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
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input id={id} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
        <Button type="submit">Add link</Button>
      </div>
      <p className="text-muted-foreground text-xs">Make sure the link is shared so anyone at DDN can open it.</p>
      {err && <p className="text-destructive text-sm">{err}</p>}
    </form>
  );
}

function FileOrLink({ checkAs, formats, deliverableId, onAccepted, hasFile, allowLink = true }: { checkAs: DeliverableType; formats?: string[]; deliverableId: string; onAccepted: Accept; hasFile: boolean; allowLink?: boolean }) {
  const drop = <FileDrop checkAs={checkAs} formats={formats} deliverableId={deliverableId} onAccepted={onAccepted} label={hasFile ? "Upload a new version" : "Choose file"} />;
  if (!allowLink) return drop;
  return (
    <Tabs defaultValue="file">
      <TabsList>
        <TabsTrigger value="file">Upload</TabsTrigger>
        <TabsTrigger value="link">Link</TabsTrigger>
      </TabsList>
      <TabsContent value="file" className="pt-2">
        {drop}
      </TabsContent>
      <TabsContent value="link" className="pt-2">
        <LinkForm onAccepted={onAccepted} />
      </TabsContent>
    </Tabs>
  );
}

const PROFILE_FIELDS = ["Preferred name", "Title", "Company"];

/** Profile details, or the one-line POP request. */
function FormInput({ d, viewer, onAccepted, compact }: { d: Deliverable; viewer: Participant; onAccepted: Accept; compact?: boolean }) {
  const last = [...d.submissions].reverse().find((s) => s.content.kind === "form");
  const prev = last?.content.kind === "form" ? last.content.fields : {};
  const isProfile = d.type === "profile";
  const [fields, setFields] = React.useState<Record<string, string>>(
    isProfile ? { "Preferred name": prev["Preferred name"] ?? viewer.name, Title: prev.Title ?? viewer.title, Company: prev.Company ?? viewer.company } : { Request: prev.Request ?? "" }
  );
  const [saved, setSaved] = React.useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        onAccepted({ kind: "form", fields });
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      }}
    >
      {isProfile ? (
        <div className={compact ? "grid gap-3 sm:grid-cols-3" : "space-y-3"}>
          {PROFILE_FIELDS.map((k) => (
            <div key={k} className="space-y-1.5">
              <Label htmlFor={k}>{k}</Label>
              <Input id={k} value={fields[k]} required onChange={(e) => setFields({ ...fields, [k]: e.target.value })} />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-1.5">
          <Label htmlFor="pop-request">What do you need as proof after the show?</Label>
          <Textarea
            id="pop-request"
            rows={4}
            required
            value={fields.Request}
            onChange={(e) => setFields({ Request: e.target.value })}
            placeholder={'For example: a wide shot of the station with visitors. If you need a specific slide on screen or exact words said on stage, paste them here, like "Powered by Vector Compute".'}
          />
        </div>
      )}
      <Button type="submit" variant={last ? "outline" : "default"}>
        {saved ? "Saved" : last ? "Save changes" : "Save"}
      </Button>
    </form>
  );
}

// ---------- Blocks per item kind ----------

const MAX_POP_REFS = 3;

/** POP request: up to 3 reference images showing what the proof needs, like the exact slide or the shot they want. */
function PopReferences({ d, canSubmit, canDelete }: { d: Deliverable; canSubmit: boolean; canDelete: (s: Submission) => boolean }) {
  const store = useStore();
  const refs = d.submissions.filter((s) => !s.isProof && s.content.kind === "file");
  return (
    <div className="space-y-2 border-t pt-4">
      <p className="font-medium">Reference images (optional, up to {MAX_POP_REFS})</p>
      <p className="text-muted-foreground text-sm">Show us exactly what the proof needs: the slide that has to be on screen, the logo placement, the shot you want. PNG, JPG or WebP.</p>
      {refs.length > 0 && <FileList subs={refs} currentLabel={null} canDelete={canDelete} onDelete={(s) => store.deleteSubmission(d.id, s.id)} />}
      {canSubmit && refs.length < MAX_POP_REFS && (
        <FileDrop checkAs="pop_form" formats={["png", "jpg", "jpeg", "webp"]} deliverableId={d.id} label={`Add image (${refs.length} of ${MAX_POP_REFS})`} onAccepted={(c, f) => store.submit(d.id, c, "Reference image", undefined, f)} />
      )}
    </div>
  );
}

/** "We build" fixtures: the sponsor tells us the messaging and sends any graphics. We build it and post a proof. */
function ContentBlock({ d, canSubmit, canDelete }: { d: Deliverable; canSubmit: boolean; canDelete: (s: Submission) => boolean }) {
  const store = useStore();
  const forms = d.submissions.filter((s) => s.content.kind === "form");
  const last = forms[forms.length - 1];
  const files = d.submissions.filter((s) => !s.isProof && s.content.kind !== "form");
  const [text, setText] = React.useState(last?.content.kind === "form" ? last.content.fields.Messaging ?? "" : "");
  const [saved, setSaved] = React.useState(false);
  return (
    <div className="space-y-4">
      {canSubmit ? (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            store.submit(d.id, { kind: "form", fields: { Messaging: text.trim() } });
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }}
        >
          <Label htmlFor="messaging">Messaging</Label>
          <Textarea id="messaging" rows={4} required value={text} onChange={(e) => setText(e.target.value)} placeholder="Headline, any lines you want on it, and anything we should show or avoid." />
          <Button type="submit" variant={last ? "outline" : "default"}>
            {saved ? "Saved" : last ? "Save changes" : "Save"}
          </Button>
        </form>
      ) : last?.content.kind === "form" ? (
        <div className="text-sm">
          <p className="font-medium">Messaging</p>
          <p className="whitespace-pre-wrap">{last.content.fields.Messaging}</p>
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">No messaging yet.</p>
      )}
      <div className="space-y-2">
        <p className="text-sm font-medium">Graphics (optional)</p>
        <FileList subs={files} canDelete={canDelete} onDelete={(s) => store.deleteSubmission(d.id, s.id)} />
        {canSubmit && <FileOrLink checkAs={d.type} formats={d.formats} deliverableId={d.id} hasFile={files.length > 0} onAccepted={(c, f) => store.submit(d.id, c, undefined, undefined, f)} />}
      </div>
    </div>
  );
}

/** Kit items: several files as one task, one slot each. Speaker profiles add name and title on top. */
function KitBlock({ d, me, canSubmit, canDelete }: { d: Deliverable; me: Participant; canSubmit: boolean; canDelete: (s: Submission) => boolean }) {
  const store = useStore();
  const { slots, latest, filled, total, hasDetails } = kitProgress(d);
  const details = [...d.submissions].reverse().find((s) => s.content.kind === "form");
  return (
    <div className="space-y-5">
      <p className="text-muted-foreground text-sm">
        {filled} of {total} in.{" "}
        {d.status === "changes_requested"
          ? "We asked for a change. See the comment above and upload a new version of that file."
          : isDone(d)
            ? "Approved."
            : filled === total
              ? "We're reviewing it."
              : "It comes to us for review once everything is in."}
      </p>
      {d.type === "profile" && (
        <div className="space-y-3 rounded-lg border p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="font-medium">Name and title</p>
            {hasDetails ? details?.review ? null : <CheckCircle2Icon className="size-4 text-emerald-600" /> : <span className="text-muted-foreground text-xs">Missing</span>}
          </div>
          <PieceNote sub={details} />
          {canSubmit ? (
            <FormInput d={d} viewer={me} compact onAccepted={(c) => store.submit(d.id, c)} />
          ) : details?.content.kind === "form" ? (
            <p className="text-sm">{Object.values(details.content.fields).filter(Boolean).join(" · ")}</p>
          ) : (
            <p className="text-muted-foreground text-sm">Not filled in yet.</p>
          )}
        </div>
      )}
      {slots.map((sl: KitSlot) => {
        const meta = KIT_SLOTS[sl];
        const subs = d.submissions.filter((x) => x.slot === sl);
        return (
          <div key={sl} className="space-y-2 rounded-lg border p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="font-medium">{meta.label}</p>
              {latest[sl] ? latest[sl]?.review ? null : <CheckCircle2Icon className="size-4 text-emerald-600" /> : <span className="text-muted-foreground text-xs">Missing</span>}
            </div>
            <PieceNote sub={latest[sl]} />
            <p className="text-muted-foreground text-xs">{TYPE_INFO[meta.checkAs].rules}</p>
            <FileList subs={subs} canDelete={canDelete} onDelete={(s) => store.deleteSubmission(d.id, s.id)} />
            {canSubmit && (
              <FileOrLink
                checkAs={meta.checkAs}
                deliverableId={d.id}
                hasFile={subs.length > 0}
                allowLink={meta.allowLink}
                onAccepted={(c, f) => store.submit(d.id, c, undefined, sl, f)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Demo zone: bring your own laptop, or send a loop for our screen. */
function DemoBlock({ d, canSubmit, canDelete }: { d: Deliverable; canSubmit: boolean; canDelete: (s: Submission) => boolean }) {
  const store = useStore();
  const current = demoChoice(d);
  const lastForm = [...d.submissions].reverse().find((s) => s.content.kind === "form");
  const prev = lastForm?.content.kind === "form" ? lastForm.content.fields : {};
  const [choice, setChoice] = React.useState<"laptop" | "loop" | null>(current);
  const [equipment, setEquipment] = React.useState(prev.Equipment ?? "");
  const [staff, setStaff] = React.useState(prev.Staff ?? "");
  const [saved, setSaved] = React.useState(false);
  const files = d.submissions.filter((s) => !s.isProof && s.content.kind !== "form");

  const save = () => {
    store.submit(d.id, { kind: "form", fields: { Setup: choice === "laptop" ? "Own laptop" : "Loop", ...(choice === "laptop" ? { Equipment: equipment } : {}), Staff: staff } });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const options: { key: "laptop" | "loop"; title: string; body: string }[] = [
    { key: "laptop", title: "We'll bring our own laptop", body: "Plug into the demo zone screen by HDMI and run your demo live." },
    { key: "loop", title: "Play a loop", body: "Send us an MP4 or an auto-advancing PPTX and we'll run it on the screen." },
  ];

  if (!canSubmit) {
    return (
      <div className="space-y-3 text-sm">
        <p>
          <span className="text-muted-foreground">Setup: </span>
          {current === "laptop" ? "Bringing their own laptop" : current === "loop" ? "Playing a loop" : "Not chosen yet"}
        </p>
        {prev.Equipment && (
          <p>
            <span className="text-muted-foreground">Equipment: </span>
            {prev.Equipment}
          </p>
        )}
        {prev.Staff && (
          <p>
            <span className="text-muted-foreground">Staffing the station: </span>
            {prev.Staff}
          </p>
        )}
        {files.length > 0 && <FileList subs={files} canDelete={canDelete} onDelete={(s) => store.deleteSubmission(d.id, s.id)} />}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Demo setup">
        {options.map((o) => (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={choice === o.key}
            onClick={() => setChoice(o.key)}
            className={`rounded-lg border p-4 text-left transition-colors ${choice === o.key ? "border-primary ring-primary/20 ring-2" : "hover:bg-muted/50"}`}
          >
            <p className="font-medium">{o.title}</p>
            <p className="text-muted-foreground mt-1 text-sm">{o.body}</p>
          </button>
        ))}
      </div>
      {choice && (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          {choice === "laptop" && (
            <div className="space-y-1.5">
              <Label htmlFor="equipment">What are you bringing?</Label>
              <Input id="equipment" value={equipment} onChange={(e) => setEquipment(e.target.value)} placeholder="For example: MacBook Pro with a USB-C to HDMI adapter" />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="staff">Who&apos;s staffing the station?</Label>
            <Input id="staff" required value={staff} onChange={(e) => setStaff(e.target.value)} placeholder="Names, and which days if it changes" />
          </div>
          <Button type="submit" variant={current === choice ? "outline" : "default"}>
            {saved ? "Saved" : current ? "Save changes" : "Save"}
          </Button>
        </form>
      )}
      {choice === "loop" && (
        <div className="space-y-2 border-t pt-4">
          <p className="text-sm font-medium">Your loop</p>
          <p className="text-muted-foreground text-xs">MP4 or a PPTX set to auto-advance, 1920 x 1080, no audio. Send big files as a link.</p>
          <FileList subs={files} canDelete={canDelete} onDelete={(s) => store.deleteSubmission(d.id, s.id)} />
          <FileOrLink
            checkAs="demo_content"
            formats={d.formats}
            deliverableId={d.id}
            hasFile={files.length > 0}
            onAccepted={(c, f) => {
              // Uploading a loop also records the choice, so nobody has to save twice.
              if (current !== "loop") store.submit(d.id, { kind: "form", fields: { Setup: "Loop", Staff: staff } });
              store.submit(d.id, c, undefined, undefined, f);
            }}
          />
        </div>
      )}
    </div>
  );
}

function ProofBlock({ d, isAdmin }: { d: Deliverable; isAdmin: boolean }) {
  if (d.parts?.length) {
    return (
      <div className="space-y-4">
        <p className="text-muted-foreground text-sm">Each piece is approved on its own.</p>
        {d.parts.map((part) => (
          <ProofPart key={part} d={d} part={part} isAdmin={isAdmin} />
        ))}
      </div>
    );
  }
  return <ProofPart d={d} isAdmin={isAdmin} />;
}

const PART_LABEL: Record<PartStatus, string> = { proof_ready: "Ready to review", approved: "Approved", changes_requested: "Changes requested" };

/** One proof: the files DDN posted, approve or ask for changes, and a place for DDN to post the next version. */
function ProofPart({ d, part, isAdmin }: { d: Deliverable; part?: string; isAdmin: boolean }) {
  const store = useStore();
  const [comment, setComment] = React.useState("");
  const [asking, setAsking] = React.useState(false);
  const proofs = d.submissions.filter((s) => s.isProof && (part ? s.part === part : !s.part));
  const state: PartStatus | undefined = part ? d.partStatus?.[part] : d.status === "proof_ready" ? "proof_ready" : undefined;
  const ready = part ? state === "proof_ready" : d.status === "proof_ready";
  const approve = () => (part ? store.setPartStatus(d.id, part, "approved") : store.setStatus(d.id, "approved", "Approved by sponsor."));
  const askChanges = (text: string) => (part ? store.setPartStatus(d.id, part, "changes_requested", text) : store.setStatus(d.id, "changes_requested", text));

  return (
    <div className={part ? "space-y-3 rounded-md border p-3" : "space-y-4"}>
      {part && (
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium">{part}</p>
          {state && (
            <Badge variant={state === "approved" ? "secondary" : "outline"} className={state === "changes_requested" ? "border-amber-300 text-amber-800" : undefined}>
              {PART_LABEL[state]}
            </Badge>
          )}
        </div>
      )}
      {proofs.length ? (
        <FileList subs={proofs} currentLabel="Latest proof" canDelete={() => isAdmin} onDelete={(s) => store.deleteSubmission(d.id, s.id)} />
      ) : (
        <p className="text-muted-foreground text-sm">DDN hasn&apos;t posted {part ? "this proof" : "a proof"} yet.</p>
      )}

      {!isAdmin && ready && !asking && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={approve}>{part ? `Approve ${part.toLowerCase()}` : "Approve proof"}</Button>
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
            askChanges(comment);
            setAsking(false);
            setComment("");
          }}
        >
          <Label htmlFor={`changes-${part ?? "proof"}`}>What needs to change?</Label>
          <Textarea id={`changes-${part ?? "proof"}`} required value={comment} onChange={(e) => setComment(e.target.value)} />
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
          <p className="text-sm font-medium">{proofs.length ? "Post a revised proof" : "Post proof for approval"}</p>
          <FileOrLink checkAs="proof" deliverableId={d.id} hasFile={proofs.length > 0} onAccepted={(c, f) => store.postProof(d.id, c, undefined, f, part)} />
        </div>
      )}
    </div>
  );
}

/** Proof of performance: DDN posts photos, video and links after the show, then sends them to the sponsor. */
function PopBlock({ d, isAdmin }: { d: Deliverable; isAdmin: boolean }) {
  const store = useStore();
  const ev = store.state.events[0];
  const unlocked = isPopUnlocked(ev);
  const files = d.submissions;

  if (!isAdmin && !unlocked) {
    return (
      <div className="bg-muted/40 text-muted-foreground flex items-start gap-3 rounded-lg border border-dashed p-4 text-sm">
        <LockIcon className="mt-0.5 size-4 shrink-0" />
        <p>Opens after the show ends on {formatDate(ev.endDate)}. We&apos;ll post the photos and video here.</p>
      </div>
    );
  }

  if (!isAdmin) {
    if (d.status !== "delivered") return <p className="text-muted-foreground text-sm">We&apos;re putting your proof of performance together. It will be here by {formatDate(d.dueDate)}.</p>;
    return <FileList subs={files} currentLabel={null} canDelete={() => false} onDelete={() => {}} />;
  }

  return (
    <div className="space-y-4">
      {!unlocked && (
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <LockIcon className="size-3.5" /> You can upload now. The {d.ownerType === "session" ? "speaker" : "sponsor"} sees these once the event is marked wrapped.
        </p>
      )}
      <FileList subs={files} currentLabel={null} canDelete={() => true} onDelete={(s) => store.deleteSubmission(d.id, s.id)} />
      <FileOrLink checkAs="pop_report" deliverableId={d.id} hasFile={false} onAccepted={(c, f) => store.submit(d.id, c, undefined, undefined, f)} />
      <div className="flex items-center gap-3 border-t pt-4">
        <Button disabled={files.length === 0} onClick={() => store.deliverPop(d.id)}>
          <SendIcon /> {d.status === "delivered" ? "Send update" : `Send to ${d.ownerType === "session" ? "speaker" : "sponsor"}`}
        </Button>
        <span className="text-muted-foreground text-xs">
          {d.status === "delivered" ? "Sent." : "Nothing is shared until you send."}
        </span>
      </div>
    </div>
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
  const sponsorship = d.ownerType === "sponsorship" ? state.sponsorships.find((s) => s.id === d.ownerId) : null;
  const backHref = !isAdmin ? "/portal/" : sponsorship ? `/admin/sponsor/?s=${encodeURIComponent(sponsorship.sponsor)}` : d.participantId ? `/admin/speaker/?id=${d.participantId}` : "/admin/";
  const backLabel = !isAdmin ? "Back" : sponsorship ? sponsorship.sponsor : d.participantId ? personName(state, d.participantId) : "Agenda";
  const session = d.ownerType === "session" ? state.sessions.find((s) => s.id === d.ownerId) : null;
  const activity = state.experiences.find((a) => a.id === (session?.experienceId ?? sponsorship?.experienceId));
  const own = d.submissions.filter((s) => !s.isProof);

  // Participants can submit until the item locks; admins can always remove a bad file.
  const canSubmit = !isAdmin && !locked;
  // Once a task is done nobody deletes from it. Participants also can't once it's locked or past due.
  const canDelete = (s: Submission) => !isDone(d) && (isAdmin || (s.by === me.id && !locked && !isOverdue(d) && !s.isProof));
  const liaison = d.ownerType === "sponsorship" ? sponsorLiaison(state, state.sponsorships.find((x) => x.id === d.ownerId)?.sponsor ?? "") : speakerLiaison(state, me);
  const submit: Accept = (c, f) => {
    store.submit(d.id, c, undefined, undefined, f);
    setJustSent(c.kind === "form" ? "Saved." : "Got it. We'll review it and let you know.");
  };

  const title =
    info.input === "proof"
      ? isAdmin
        ? "Proof"
        : "Proof to approve"
      : info.input === "pop_delivery"
        ? "Files from the show"
        : info.input === "demo_choice"
          ? "How you'll run the demo"
          : info.input === "content"
            ? "What should it say?"
            : info.input === "kit"
            ? d.type === "profile"
              ? "Your details"
              : "Files"
            : isAdmin
              ? "Submission"
              : nextMove(d) === "participant"
                ? "What to send"
                : "What you sent";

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
          <div className="flex items-start gap-4">
            {/* The full speaker guide and downloads, kept apart from this task's own notes. */}
            {session && activity && <SpeakerGuidelinesButton activity={activity} />}
            <div className="flex flex-col items-end gap-1">
              <StatusBadge d={d} />
              <DueText d={d} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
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
              <CardTitle className="text-base">{title}</CardTitle>
              {/* One set of notes per task: the package's guidelines when it has them, otherwise the standard rules. */}
              {d.guidelines?.length ? (
                <div className="pt-1">
                  <TaskGuidelines items={d.guidelines} />
                </div>
              ) : (
                <CardDescription>
                  {info.rules}
                  {d.formats?.length ? ` Accepted here: ${d.formats.map((f) => f.toUpperCase()).join(" or ")}.` : ""}
                </CardDescription>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {justSent && (
                <Alert>
                  <CheckCircle2Icon />
                  <AlertTitle>{justSent}</AlertTitle>
                </Alert>
              )}

              {!isAdmin && locked && info.input !== "proof" && (
                <Alert>
                  <LockIcon />
                  <AlertTitle>Uploads are locked</AlertTitle>
                  <AlertDescription>
                    <p>The due date has passed. Contact your DDN liaison to reopen this item.</p>
                    {liaison && <LiaisonContact person={liaison} label="Your DDN liaison" />}
                  </AlertDescription>
                </Alert>
              )}
              {!isAdmin && !locked && isOverdue(d) && (
                <Alert>
                  <ClockIcon />
                  <AlertTitle>This is past due</AlertTitle>
                  <AlertDescription>
                    <p>Upload as soon as you can. If you need more time, contact your DDN liaison.</p>
                    {liaison && <LiaisonContact person={liaison} label="Your DDN liaison" />}
                  </AlertDescription>
                </Alert>
              )}

              {d.templates?.length ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium">Start from our template</p>
                  {d.templates.map((t) => (
                    <a key={t.href + t.label} href={t.href} download className="flex items-center gap-2 text-sm underline">
                      <DownloadIcon className="size-4" /> {t.label}
                    </a>
                  ))}
                </div>
              ) : null}
              {info.input === "content" && <ContentBlock d={d} canSubmit={canSubmit} canDelete={canDelete} />}
              {info.input === "kit" && <KitBlock d={d} me={me} canSubmit={canSubmit} canDelete={canDelete} />}
              {info.input === "demo_choice" && <DemoBlock d={d} canSubmit={canSubmit} canDelete={canDelete} />}
              {info.input === "proof" && <ProofBlock d={d} isAdmin={isAdmin} />}
              {info.input === "pop_delivery" && <PopBlock d={d} isAdmin={isAdmin} />}

              {(info.input === "file" || info.input === "file_or_link") && (
                <>
                  <PieceNote sub={own[own.length - 1]} />
                  <FileList subs={own} canDelete={canDelete} onDelete={(s) => store.deleteSubmission(d.id, s.id)} />
                  {isAdmin && own.length === 0 && <p className="text-muted-foreground text-sm">Nothing submitted yet.</p>}
                  {canSubmit && own.length > 0 && isDone(d) && <p className="text-muted-foreground text-sm">Already approved. A new version goes back for review.</p>}
                  {canSubmit && <FileOrLink checkAs={d.type} formats={d.formats} deliverableId={d.id} hasFile={own.length > 0} allowLink={info.input === "file_or_link"} onAccepted={submit} />}
                </>
              )}

              {info.input === "form" && (
                <>
                  {isAdmin && (own.length ? <FileList subs={own.filter((s) => s.content.kind === "form")} canDelete={() => false} onDelete={() => {}} /> : <p className="text-muted-foreground text-sm">Nothing submitted yet.</p>)}
                  {canSubmit && <FormInput d={d} viewer={me} onAccepted={submit} />}
                  {d.type === "pop_form" && <PopReferences d={d} canSubmit={canSubmit} canDelete={canDelete} />}
                </>
              )}
            </CardContent>
          </Card>


        </div>

        <div className="space-y-6">
          {isAdmin && d.type !== "pop_report" && <ReviewPanel key={d.id + d.status} d={d} />}
          <HistoryCard d={d} />
        </div>
      </div>
    </div>
  );
}

/** One upload in the review panel: its current review, and approve, approve with edits, or send back. */
function PieceReviewRow({ d, label, sub }: { d: Deliverable; label: string; sub?: Submission }) {
  const store = useStore();
  const [mode, setMode] = React.useState<null | "approved_with_changes" | "changes_requested">(null);
  const [note, setNote] = React.useState("");
  const r = sub?.review;
  return (
    <div className="space-y-2 rounded-md border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{label}</p>
          <p className="text-muted-foreground truncate text-xs">{sub ? describeContent(sub.content) : "Not uploaded yet"}</p>
        </div>
        {r && <ReviewBadge status={r.status} />}
      </div>
      {sub && !mode && (
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant={r?.status === "approved" ? "secondary" : "default"} onClick={() => store.reviewUpload(d.id, sub.id, "approved")}>
            Approve
          </Button>
          <Button size="sm" variant="outline" onClick={() => setMode("approved_with_changes")}>
            Approve with edits
          </Button>
          <Button size="sm" variant="outline" onClick={() => setMode("changes_requested")}>
            Send back
          </Button>
        </div>
      )}
      {sub && mode && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            store.reviewUpload(d.id, sub.id, mode, note.trim() || undefined);
            setMode(null);
            setNote("");
          }}
        >
          <Textarea
            aria-label={mode === "changes_requested" ? "What needs to change" : "What we'll adjust"}
            required={mode === "changes_requested"}
            placeholder={mode === "changes_requested" ? "What needs to change" : "What we'll adjust on our side (optional)"}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm">
              {mode === "changes_requested" ? "Send back" : "Approve with edits"}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setMode(null)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
      {r?.note && <p className="text-muted-foreground text-xs">&ldquo;{r.note}&rdquo;</p>}
    </div>
  );
}

function ReviewBadge({ status }: { status: UploadReview["status"] }) {
  const cls = status === "changes_requested" ? "border-amber-300 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-700";
  return (
    <Badge variant="outline" className={cls}>
      {REVIEW_LABEL[status]}
    </Badge>
  );
}

/** What DDN said about one upload, shown to the participant next to it. */
function PieceNote({ sub }: { sub?: Submission }) {
  if (!sub?.review) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <ReviewBadge status={sub.review.status} />
      {sub.review.note && <span className="text-muted-foreground">{sub.review.note}</span>}
    </div>
  );
}

function ReviewPanel({ d }: { d: Deliverable }) {
  const store = useStore();
  const { state } = store;
  const isProof = d.type === "proof";
  const pieces = reviewPieces(d);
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
        {pieces.length > 0 ? (
          <div className="space-y-3">
            <p className="text-sm">
              <span className="font-semibold">Status: </span>
              {STATUS_LABEL[d.status]}
              <span className="text-muted-foreground block text-xs">Set by the reviews below. Approve each upload, or send it back.</span>
            </p>
            {pieces.map((p) => (
              <PieceReviewRow key={p.key + (p.sub?.id ?? "")} d={d} label={p.label} sub={p.sub} />
            ))}
          </div>
        ) : (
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
        )}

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
