"use client";

import * as React from "react";
import { CheckIcon, CopyIcon, MailIcon } from "lucide-react";
import { deliverablesFor, ownerLabel, sponsorLiaison, speakerLiaison, useStore } from "@/lib/store";
import { daysBetween, formatDate, isOverdue, nextMove, today } from "@/lib/rules";
import { linkUrl } from "@/components/add-person";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/ui/native-select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { AppState, Deliverable, Participant } from "@/lib/types";

const SOON_DAYS = 14;

/**
 * A ready-to-send follow-up for one person: where they stand, what's next, and their own sign-in link.
 * Admins paste it into their own email. Nothing is sent from the app.
 */
function buildEmail(state: AppState, person: Participant, link: string, from: Participant | null, sponsor?: string) {
  const ev = state.events[0];
  const items = deliverablesFor(state, person).filter((d) => !sponsor || state.sponsorships.find((s) => s.id === d.ownerId)?.sponsor === sponsor);
  const theirs = items.filter((d) => nextMove(d) === "participant");
  const overdue = theirs.filter((d) => isOverdue(d));
  const review = theirs.filter((d) => !isOverdue(d) && d.status === "proof_ready");
  const soon = theirs.filter((d) => !isOverdue(d) && d.status !== "proof_ready" && daysBetween(today(), d.dueDate) <= SOON_DAYS);
  const later = theirs.filter((d) => !overdue.includes(d) && !review.includes(d) && !soon.includes(d));
  const withUs = items.filter((d) => nextMove(d) === "ddn").length;
  const done = items.filter((d) => nextMove(d) === "done").length;

  const where = (d: Deliverable) => {
    const { what } = ownerLabel(state, d);
    return what && what !== "All packages" && !d.label.startsWith(what) ? ` (${what})` : "";
  };
  const line = (d: Deliverable) => `- ${d.label}${where(d)}, due ${formatDate(d.dueDate, { weekday: "short", month: "short", day: "numeric" })}`;
  const section = (title: string, list: Deliverable[]) => (list.length ? [title, ...list.map(line), ""] : []);

  const first = person.name.split(" ")[0];
  const who = sponsor ?? "your session";
  const subject = overdue.length
    ? `${ev.name}: ${overdue.length} overdue for ${sponsor ?? "your session"}`
    : theirs.length
      ? `${ev.name}: next steps for ${sponsor ?? "your session"}`
      : `${ev.name}: you're all set`;

  const status =
    theirs.length === 0
      ? `You're all caught up for ${who}. Nothing is waiting on you right now.`
      : `Here's where things stand for ${who}. ${theirs.length} ${theirs.length === 1 ? "item needs" : "items need"} you${overdue.length ? `, and ${overdue.length} ${overdue.length === 1 ? "is" : "are"} past due` : ""}.`;

  const body = [
    `Hi ${first},`,
    "",
    status,
    "",
    ...section("Overdue", overdue),
    ...section("Ready for you to review", review),
    ...section(`Due in the next ${SOON_DAYS} days`, soon),
    ...section("Coming up", later),
    withUs || done ? `${withUs ? `${withUs} ${withUs === 1 ? "item is" : "items are"} with us` : ""}${withUs && done ? " and " : ""}${done ? `${done} ${done === 1 ? "is" : "are"} done` : ""}. Nothing needed from you on those.` : null,
    withUs || done ? "" : null,
    "Sign in here to upload files or approve proofs:",
    link,
    sponsor ? "The link is yours alone, so please don't forward it. Each person on your team gets their own." : "The link is yours alone, so please don't forward it.",
    "",
    "Thanks,",
    from?.name.split(" ")[0] ?? "The DDN events team",
  ]
    .filter((l) => l !== null)
    .join("\n");

  return { subject, body, theirs: theirs.length };
}

export function FollowUpEmail({ people, sponsor, label = "Copy follow-up email" }: { people: Participant[]; sponsor?: string; label?: string }) {
  const [open, setOpen] = React.useState(false);
  if (people.length === 0) return null;
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <MailIcon /> {label}
      </Button>
      {open && <FollowUpDialog people={people} sponsor={sponsor} onClose={() => setOpen(false)} />}
    </>
  );
}

function FollowUpDialog({ people, sponsor, onClose }: { people: Participant[]; sponsor?: string; onClose: () => void }) {
  const store = useStore();
  const { state, me } = store;
  const [personId, setPersonId] = React.useState(people[0].id);
  const person = people.find((p) => p.id === personId) ?? people[0];
  // One link per person, made when the email is first opened for them.
  const [links, setLinks] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    if (links[person.id]) return;
    const token = store.createLink(person.id);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLinks((l) => ({ ...l, [person.id]: linkUrl(token) }));
  }, [person.id, links, store]);

  const link = links[person.id] ?? "";
  const liaison = sponsor ? sponsorLiaison(state, sponsor) : speakerLiaison(state, person);
  const email = buildEmail(state, person, link, me ?? liaison ?? null, sponsor);
  const [edited, setEdited] = React.useState<Record<string, string>>({});
  const body = edited[person.id] ?? email.body;
  const [copied, setCopied] = React.useState<"" | "body" | "all">("");

  const copy = async (what: "body" | "all") => {
    const text = what === "all" ? `To: ${person.email}\nSubject: ${email.subject}\n\n${body}` : body;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older browsers: select the text so it can be copied by hand.
      document.getElementById("follow-up-body")?.focus();
    }
    setCopied(what);
    setTimeout(() => setCopied(""), 1500);
  };
  const mailto = `mailto:${encodeURIComponent(person.email)}?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(body)}`;

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Follow-up email</DialogTitle>
          <DialogDescription>Their status and next steps, with their own sign-in link. Edit it here, then copy it into your email or open it in your mail app.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {people.length > 1 && (
            <div className="space-y-1.5">
              <Label htmlFor="follow-up-person">To</Label>
              <NativeSelect id="follow-up-person" value={person.id} onChange={(e) => setPersonId(e.target.value)}>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}, {p.email}
                  </option>
                ))}
              </NativeSelect>
              <p className="text-muted-foreground text-xs">Each contact gets their own link, so send one email each.</p>
            </div>
          )}
          <div className="grid gap-1 text-sm">
            <p>
              <span className="text-muted-foreground">To: </span>
              {person.email}
            </p>
            <p>
              <span className="text-muted-foreground">Subject: </span>
              {email.subject}
            </p>
          </div>
          <Textarea id="follow-up-body" rows={16} className="font-mono text-xs" value={body} onChange={(e) => setEdited({ ...edited, [person.id]: e.target.value })} />
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="ghost" asChild>
            <a href={mailto}>
              <MailIcon /> Open in mail app
            </a>
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => copy("all")}>
              {copied === "all" ? <CheckIcon /> : <CopyIcon />} Copy with subject
            </Button>
            <Button onClick={() => copy("body")}>
              {copied === "body" ? <CheckIcon /> : <CopyIcon />} Copy email
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
