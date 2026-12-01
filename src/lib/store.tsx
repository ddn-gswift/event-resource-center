"use client";

import * as React from "react";
import { buildSeed, STATE_VERSION } from "./seed";
import { canEditPackage, daysBetween, isComplete, isSuperAdmin, KIT_SLOTS, today } from "./rules";
import { clearFiles, deleteFile, putFile } from "./files";
import { itemsAddedByPackage, POP_ITEMS, sessionItems, sponsorshipItems } from "./generate";
import type { Activity, AppState, DeadlineKey, Deliverable, EventRecord, KitSlot, PackageTemplate, Participant, ScheduleBlock, Session, Sponsorship, Status, SubmissionContent } from "./types";

// Mock backend. Everything lives in this browser's localStorage. Each action
// here maps to one future Supabase call (insert, update, storage upload,
// auth.signInWithOtp), so the UI does not change when the backend arrives.

const STATE_KEY = "erc-state";
const SESSION_KEY = "erc-session";
const SWITCH_KEY = "erc-switch-origin";
/** Temporary: this admin gets the "view as" switcher. */
export const SWITCHER_ADMIN_ID = "p_admin_brand";

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;
const now = () => new Date().toISOString();

interface Store {
  state: AppState;
  me: Participant | null;
  signInWithEmail: (email: string) => { token: string } | { error: string };
  redeemLink: (token: string) => Participant | null;
  signInAs: (participantId: string) => void;
  signOut: () => void;
  /** Temporary view switcher. Who started switching, if anyone. */
  switchOrigin: string | null;
  canSwitch: boolean;
  switchTo: (participantId: string) => void;
  resetDemo: () => void;

  addParticipant: (p: Omit<Participant, "id">) => { participant: Participant; token: string } | { error: string };
  createLink: (participantId: string) => string;

  addSession: (s: Omit<Session, "id" | "eventId">) => void;
  updateSession: (id: string, patch: Partial<Session>) => void;
  addSponsorship: (input: { sponsor: string; packageId: string; contactIds: string[]; extra?: string; requiresPop?: boolean }) => void;
  setRequiresPop: (sponsor: string, on: boolean) => void;

  submit: (deliverableId: string, content: SubmissionContent, note?: string, slot?: KitSlot, file?: File) => void;
  deleteSubmission: (deliverableId: string, submissionId: string) => void;
  savePackage: (pk: PackageTemplate) => void;
  setWrapped: (wrapped: boolean) => void;
  /** Super admin only: event details, activity locations, agenda blocks. */
  updateEvent: (patch: Partial<Pick<EventRecord, "name" | "venue" | "startDate" | "endDate" | "timezoneLabel">>) => void;
  updateActivity: (id: string, patch: Partial<Pick<Activity, "name" | "place" | "venue">>) => void;
  saveBlock: (activityIds: string[], block: ScheduleBlock, previous?: ScheduleBlock) => void;
  deleteBlock: (activityIds: string[], block: ScheduleBlock) => void;
  /** Set a default due date by picking the date. Moves every item on that default that nobody changed by hand. */
  setDefaultDeadline: (key: DeadlineKey, date: string) => void;
  addActivity: (input: Pick<Activity, "name" | "place" | "usedBy" | "where" | "venue">) => void;
  deliverPop: (deliverableId: string) => void;
  postProof: (deliverableId: string, content: SubmissionContent, note?: string, file?: File) => void;
  setStatus: (deliverableId: string, status: Status, comment?: string) => void;
  addComment: (deliverableId: string, text: string) => void;
  reopen: (deliverableId: string) => void;
  setDueDate: (deliverableId: string, date: string) => void;
  logEvent: (action: string, deliverableId?: string, detail?: string) => void;
}

const StoreContext = React.createContext<Store | null>(null);

function load(): AppState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed.version === STATE_VERSION) return parsed;
    }
  } catch {
    /* fall through to seed */
  }
  return buildSeed();
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AppState | null>(null);
  const [meId, setMeId] = React.useState<string | null>(null);
  const [switchOrigin, setSwitchOrigin] = React.useState<string | null>(null);

  // Browser only: read storage after mount so the static HTML stays neutral.
  React.useEffect(() => {
    // Hydrating from localStorage, an external system, once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(load());
    try {
      setMeId(localStorage.getItem(SESSION_KEY));
      setSwitchOrigin(localStorage.getItem(SWITCH_KEY));
    } catch {
      /* ignore */
    }
  }, []);

  React.useEffect(() => {
    if (!state) return;
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: keep working in memory */
    }
  }, [state]);

  const persistSession = (id: string | null) => {
    setMeId(id);
    try {
      if (id) localStorage.setItem(SESSION_KEY, id);
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  };

  const persistOrigin = (id: string | null) => {
    setSwitchOrigin(id);
    try {
      if (id) localStorage.setItem(SWITCH_KEY, id);
      else localStorage.removeItem(SWITCH_KEY);
    } catch {
      /* ignore */
    }
  };

  const me = state && meId ? state.participants.find((p) => p.id === meId) ?? null : null;

  const update = React.useCallback((fn: (s: AppState) => AppState) => setState((s) => (s ? fn(s) : s)), []);

  const logEntry = (s: AppState, action: string, deliverableId?: string, detail?: string): AppState => ({
    ...s,
    log: [...s.log, { id: uid("l"), at: now(), by: me?.id ?? "system", action, deliverableId, detail }],
  });

  const patchDeliverable = (s: AppState, id: string, fn: (d: Deliverable) => Deliverable): AppState => ({
    ...s,
    deliverables: s.deliverables.map((d) => (d.id === id ? fn(d) : d)),
  });

  if (!state) return null;

  const store: Store = {
    state,
    me,

    signInWithEmail(email) {
      const p = state.participants.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
      if (!p) return { error: "No invite found for that email. Ask your DDN contact to add you." };
      const token = uid("ml");
      update((s) => ({ ...s, links: [...s.links, { token, participantId: p.id, createdAt: now() }] }));
      return { token };
    },
    redeemLink(token) {
      const link = state.links.find((l) => l.token === token);
      if (!link) return null;
      // Links work once.
      update((s) => ({ ...s, links: s.links.filter((l) => l.token !== token) }));
      persistSession(link.participantId);
      return state.participants.find((p) => p.id === link.participantId) ?? null;
    },
    signInAs(participantId) {
      persistSession(participantId);
    },
    signOut() {
      persistSession(null);
      persistOrigin(null);
    },
    switchOrigin,
    canSwitch: switchOrigin === SWITCHER_ADMIN_ID || meId === SWITCHER_ADMIN_ID,
    switchTo(participantId) {
      const origin = switchOrigin ?? meId;
      persistOrigin(participantId === origin ? null : origin);
      persistSession(participantId);
    },
    resetDemo() {
      clearFiles();
      setState(buildSeed());
    },

    addParticipant(input) {
      if (state.participants.some((p) => p.email.toLowerCase() === input.email.toLowerCase())) {
        return { error: "Someone with that email is already added." };
      }
      const participant: Participant = { ...input, id: uid("p") };
      const token = uid("ml");
      update((s) =>
        logEntry(
          { ...s, participants: [...s.participants, participant], links: [...s.links, { token, participantId: participant.id, createdAt: now() }] },
          `Added ${participant.name} (${participant.role.replace("_", " ")}) and sent invite`
        )
      );
      return { participant, token };
    },
    createLink(participantId) {
      const token = uid("ml");
      update((s) => ({ ...s, links: [...s.links, { token, participantId, createdAt: now() }] }));
      return token;
    },

    addSession(input) {
      update((s) => {
        const session: Session = { ...input, id: uid("s"), eventId: s.events[0].id };
        const items = sessionItems({ ...s, sessions: [...s.sessions, session] }, session, () => uid("d"));
        return logEntry({ ...s, sessions: [...s.sessions, session], deliverables: [...s.deliverables, ...items] }, `Added session "${session.title}"`);
      });
    },
    updateSession(id, patch) {
      update((s) => {
        const before = s.sessions.find((x) => x.id === id);
        let deliverables = s.deliverables;
        if (before && patch.requiresPop !== undefined && !!patch.requiresPop !== !!before.requiresPop) {
          const after = { ...before, ...patch };
          deliverables = patch.requiresPop
            ? [...deliverables, ...sessionItems({ ...s, sessions: s.sessions.map((x) => (x.id === id ? after : x)) }, after, () => uid("d"), POP_ITEMS)]
            : deliverables.filter((d) => !(d.ownerId === id && (d.type === "pop_form" || d.type === "pop_report") && d.submissions.length === 0 && d.comments.length === 0));
          s = { ...s, deliverables };
        }
        const changes = before
          ? Object.entries(patch)
              .filter(([k, v]) => JSON.stringify(before[k as keyof Session]) !== JSON.stringify(v))
              .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.length + " speakers" : v}`)
              .join(", ")
          : "";
        return logEntry({ ...s, sessions: s.sessions.map((x) => (x.id === id ? { ...x, ...patch } : x)) }, `Changed session "${before?.title}"`, undefined, changes);
      });
    },
    addSponsorship({ sponsor, packageId, contactIds, extra, requiresPop }) {
      update((s) => {
        const pk = s.packages.find((p) => p.id === packageId)!;
        // A sponsor's POP tag covers all its areas, so a new area follows the existing one.
        const existing = s.sponsorships.find((x) => x.sponsor === sponsor);
        const pop = existing ? !!existing.requiresPop : !!requiresPop;
        // Particulars here are only what's specific to this sponsor. The package's own show above them.
        const sh: Sponsorship = { id: uid("sh"), eventId: s.events[0].id, activityId: pk.activityId, packageId, sponsor, particulars: extra ? [extra] : [], contactIds, requiresPop: pop };
        const items = sponsorshipItems({ ...s, sponsorships: [...s.sponsorships, sh] }, sh, () => uid("d"));
        return logEntry({ ...s, sponsorships: [...s.sponsorships, sh], deliverables: [...s.deliverables, ...items] }, `Added sponsorship: ${sponsor}, ${pk.name}`);
      });
    },
    setRequiresPop(sponsor, on) {
      update((s) => {
        const mine = s.sponsorships.filter((x) => x.sponsor === sponsor);
        const ids = new Set(mine.map((x) => x.id));
        const sponsorships = s.sponsorships.map((x) => (ids.has(x.id) ? { ...x, requiresPop: on } : x));
        let deliverables = s.deliverables;
        if (on) {
          // A POP request and a POP delivery for each package this sponsor bought.
          for (const sh of mine) deliverables = [...deliverables, ...sponsorshipItems({ ...s, sponsorships, deliverables }, { ...sh, requiresPop: on }, () => uid("d"), POP_ITEMS)];
        } else {
          // Remove POP items nobody has touched. Anything with files or comments stays.
          deliverables = deliverables.filter((d) => !(ids.has(d.ownerId) && (d.type === "pop_form" || d.type === "pop_report") && d.submissions.length === 0 && d.comments.length === 0));
        }
        return logEntry({ ...s, sponsorships, deliverables }, `${on ? "Tagged" : "Untagged"} ${sponsor} as requiring POP`);
      });
    },
    savePackage(pk) {
      if (!canEditPackage(me, pk.kind)) return;
      update((s) => {
        const exists = s.packages.some((p) => p.id === pk.id);
        const packages = exists ? s.packages.map((p) => (p.id === pk.id ? pk : p)) : [...s.packages, pk];
        const next = { ...s, packages };
        // New items flow to everyone already on this package. Removed items stay where they are.
        const added = itemsAddedByPackage(next, pk, () => uid("d"));
        return logEntry(
          { ...next, deliverables: [...s.deliverables, ...added] },
          `${exists ? "Edited" : "Created"} package "${pk.name}"`,
          undefined,
          added.length ? `${added.length} new item${added.length === 1 ? "" : "s"} added to existing ${pk.kind === "sponsor" ? "sponsors" : "sessions"}` : undefined
        );
      });
    },
    updateEvent(patch) {
      if (!isSuperAdmin(me)) return;
      update((s) => logEntry({ ...s, events: s.events.map((e, i) => (i === 0 ? { ...e, ...patch } : e)) }, "Changed event details", undefined, Object.values(patch).join(", ")));
    },
    updateActivity(id, patch) {
      if (!isSuperAdmin(me)) return;
      update((s) => {
        const before = s.activities.find((a) => a.id === id);
        return logEntry({ ...s, activities: s.activities.map((a) => (a.id === id ? { ...a, ...patch } : a)) }, `Changed ${before?.name}`, undefined, Object.values(patch).join(", "));
      });
    },
    saveBlock(activityIds, block, previous) {
      if (!isSuperAdmin(me)) return;
      const same = (b: ScheduleBlock, p: ScheduleBlock) => b.date === p.date && b.start === p.start && b.end === p.end && b.label === p.label;
      update((s) =>
        logEntry(
          {
            ...s,
            activities: s.activities.map((a) => {
              if (!activityIds.includes(a.id)) return a;
              const rest = (a.schedule ?? []).filter((b) => !(previous && same(b, previous)));
              return { ...a, schedule: [...rest, block] };
            }),
          },
          previous ? `Changed agenda block "${previous.label}"` : `Added agenda block "${block.label}"`,
          undefined,
          `${block.date} ${block.start} to ${block.end}${block.place ? `, ${block.place}` : ""}`
        )
      );
    },
    deleteBlock(activityIds, block) {
      if (!isSuperAdmin(me)) return;
      update((s) =>
        logEntry(
          {
            ...s,
            activities: s.activities.map((a) =>
              activityIds.includes(a.id) ? { ...a, schedule: (a.schedule ?? []).filter((b) => !(b.date === block.date && b.start === block.start && b.end === block.end && b.label === block.label)) } : a
            ),
          },
          `Removed agenda block "${block.label}"`
        )
      );
    },
    setDefaultDeadline(key, date) {
      if (!isSuperAdmin(me)) return;
      update((s) => {
        const ev = s.events[0];
        const days = key === "pop_delivery" ? daysBetween(ev.endDate, date) : daysBetween(date, ev.startDate);
        const events = s.events.map((e, i) => (i === 0 ? { ...e, defaultDeadlines: { ...e.defaultDeadlines, [key]: days } } : e));
        let moved = 0;
        const deliverables = s.deliverables.map((d) => {
          if (d.deadline !== key || d.dueOverridden || d.dueDate === date) return d;
          moved++;
          return { ...d, dueDate: date };
        });
        return logEntry({ ...s, events, deliverables }, `Changed the default ${key.replace("_", " ")} due date`, undefined, `${date}. ${moved} item${moved === 1 ? "" : "s"} moved.`);
      });
    },
    addActivity(input) {
      if (!isSuperAdmin(me)) return;
      update((s) => logEntry({ ...s, activities: [...s.activities, { ...input, id: uid("a"), eventId: s.events[0].id, guidelines: [] }] }, `Added location "${input.name}"`, undefined, input.place));
    },
    setWrapped(wrapped) {
      update((s) => logEntry({ ...s, events: s.events.map((e, i) => (i === 0 ? { ...e, wrapped } : e)) }, wrapped ? "Marked the event wrapped. POP delivery open." : "Reopened the event. POP delivery locked."));
    },
    deliverPop(id) {
      update((s) => logEntry(patchDeliverable(s, id, (d) => ({ ...d, status: "delivered" })), "Sent proof of performance", id));
    },

    submit(id, content, note, slot, file) {
      const subId = uid("sub");
      if (file) putFile(subId, file);
      update((s) => {
        const d = s.deliverables.find((x) => x.id === id)!;
        const replacing = d.submissions.some((x) => !x.isProof && x.slot === slot);
        const submissions = [...d.submissions, { id: subId, at: now(), by: me!.id, content, note, slot }];
        let status: Status = d.status;
        // Goes to review once everything the item asks for is in. POP files are sent separately.
        if (d.type !== "pop_report") {
          if (isComplete({ ...d, submissions })) status = "submitted";
          // Changed but not finished (a new demo setup still needs its loop): back to not started.
          else if (status !== "changes_requested") status = "not_started";
        }
        const next = patchDeliverable(s, id, (x) => ({ ...x, status, submissions }));
        const what = slot ? KIT_SLOTS[slot].label : undefined;
        const action = d.type === "pop_report" ? "Added POP file" : `${replacing ? "Replaced" : "Submitted"}${what ? ` ${what.toLowerCase()}` : ""}`;
        return logEntry(next, action, id, content.kind === "file" ? content.name : content.kind === "link" ? content.url : undefined);
      });
    },
    deleteSubmission(id, subId) {
      deleteFile(subId);
      update((s) => {
        const d = s.deliverables.find((x) => x.id === id)!;
        const gone = d.submissions.find((x) => x.id === subId);
        const submissions = d.submissions.filter((x) => x.id !== subId);
        let status = d.status;
        if (gone?.isProof) {
          if (!submissions.some((x) => x.isProof)) status = "not_started";
        } else if (d.type !== "pop_report") {
          // Something is missing again: back to not started, unless changes were already requested.
          if (!isComplete({ ...d, submissions }) && status !== "changes_requested") status = "not_started";
        }
        const name = gone?.content.kind === "file" ? gone.content.name : gone?.content.kind === "link" ? gone.content.url : undefined;
        return logEntry(patchDeliverable(s, id, (x) => ({ ...x, submissions, status })), "Deleted file", id, name);
      });
    },
    postProof(id, content, note, file) {
      const subId = uid("sub");
      if (file) putFile(subId, file);
      update((s) =>
        logEntry(
          patchDeliverable(s, id, (d) => ({
            ...d,
            status: "proof_ready",
            submissions: [...d.submissions, { id: subId, at: now(), by: me!.id, content, note, isProof: true }],
          })),
          "Posted proof",
          id,
          content.kind === "file" ? content.name : undefined
        )
      );
    },
    setStatus(id, status, comment) {
      update((s) =>
        logEntry(
          patchDeliverable(s, id, (d) => ({
            ...d,
            status,
            // Asking for changes past the due date reopens the upload, or the participant could never respond.
            reopened: status === "changes_requested" && d.type !== "proof" && d.dueDate < today() ? true : d.reopened,
            comments: comment ? [...d.comments, { id: uid("c"), at: now(), by: me!.id, text: comment }] : d.comments,
          })),
          `Set status: ${status.replace(/_/g, " ")}`,
          id,
          comment
        )
      );
    },
    addComment(id, text) {
      update((s) =>
        logEntry(
          patchDeliverable(s, id, (d) => ({ ...d, comments: [...d.comments, { id: uid("c"), at: now(), by: me!.id, text }] })),
          "Commented",
          id,
          text
        )
      );
    },
    reopen(id) {
      update((s) => logEntry(patchDeliverable(s, id, (d) => ({ ...d, reopened: true })), "Reopened upload", id));
    },
    logEvent(action, deliverableId, detail) {
      update((s) => logEntry(s, action, deliverableId, detail));
    },
    setDueDate(id, date) {
      update((s) => logEntry(patchDeliverable(s, id, (d) => ({ ...d, dueDate: date, dueOverridden: true, reopened: date >= today() ? false : d.reopened })), "Changed due date", id, date));
    },
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const s = React.useContext(StoreContext);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}

// ---------- Selectors ----------

/** A participant sees only their own sessions, packages and deliverables. */
export function deliverablesFor(state: AppState, p: Participant): Deliverable[] {
  const mySessions = new Set(state.sessions.filter((s) => s.speakerIds.includes(p.id)).map((s) => s.id));
  const mySponsorships = new Set(state.sponsorships.filter((s) => s.contactIds.includes(p.id)).map((s) => s.id));
  return state.deliverables.filter((d) => {
    if (d.ownerType === "session") return mySessions.has(d.ownerId) && (!d.participantId || d.participantId === p.id);
    return mySponsorships.has(d.ownerId);
  });
}

export function ownerLabel(state: AppState, d: Deliverable): { who: string; what: string; activity: string } {
  if (d.ownerType === "session") {
    const s = state.sessions.find((x) => x.id === d.ownerId);
    const act = state.activities.find((a) => a.id === s?.activityId);
    const person = d.participantId
      ? state.participants.find((p) => p.id === d.participantId)
      : state.participants.find((p) => p.id === s?.speakerIds[0]);
    return { who: person ? `${person.name}, ${person.company}` : "Unassigned", what: s?.title ?? "", activity: act?.name ?? "" };
  }
  const sh = state.sponsorships.find((x) => x.id === d.ownerId);
  if (d.sponsorLevel) return { who: sh?.sponsor ?? "", what: d.label, activity: "All packages" };
  const act = state.activities.find((a) => a.id === sh?.activityId);
  const pk = state.packages.find((p) => p.id === sh?.packageId);
  return { who: sh?.sponsor ?? "", what: pk?.name ?? "", activity: act?.name ?? "" };
}

export function personName(state: AppState, id?: string) {
  if (!id) return "";
  if (id === "system") return "System";
  return state.participants.find((p) => p.id === id)?.name ?? "Unknown";
}

/** Sponsorships grouped by sponsor company, in first-seen order. */
export function sponsorGroups(state: AppState, onlyIds?: Set<string>) {
  const map = new Map<string, Sponsorship[]>();
  for (const sh of state.sponsorships) {
    if (onlyIds && !onlyIds.has(sh.id)) continue;
    map.set(sh.sponsor, [...(map.get(sh.sponsor) ?? []), sh]);
  }
  return [...map.entries()].map(([sponsor, sponsorships]) => ({
    sponsor,
    sponsorships,
    contactIds: [...new Set(sponsorships.flatMap((s) => s.contactIds))],
    items: state.deliverables.filter((d) => d.ownerType === "sponsorship" && sponsorships.some((s) => s.id === d.ownerId)),
  }));
}

export function itemsFor(state: AppState, ownerId: string) {
  return state.deliverables.filter((d) => d.ownerId === ownerId).sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.label.localeCompare(b.label));
}
