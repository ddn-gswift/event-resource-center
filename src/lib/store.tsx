"use client";

import * as React from "react";
import { buildSeed, STATE_VERSION } from "./seed";
import { SPONSOR_LEVEL_TYPES, TYPE_INFO, today } from "./rules";
import type { AppState, Deliverable, Participant, Session, Sponsorship, Status, SubmissionContent } from "./types";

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
  addSponsorship: (input: { sponsor: string; packageId: string; contactIds: string[]; extra?: string }) => void;

  submit: (deliverableId: string, content: SubmissionContent, note?: string) => void;
  postProof: (deliverableId: string, content: SubmissionContent, note?: string) => void;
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
        const ev = s.events[0];
        const session: Session = { ...input, id: uid("s"), eventId: ev.id };
        const deckDue = addDaysSafe(ev.startDate, -ev.defaultDeadlines.deck);
        const profileDue = addDaysSafe(ev.startDate, -ev.defaultDeadlines.speaker_profile);
        const lead = s.participants.find((p) => p.id === input.speakerIds[0]);
        const reviewer = lead?.group === "partner" ? "p_admin_partner" : lead?.group === "ddn" ? "p_admin_ddn" : lead?.group === "customer" ? "p_admin_customer" : "p_admin_brand";
        const items: Deliverable[] = [];
        for (const spId of input.speakerIds) {
          const sp = s.participants.find((p) => p.id === spId);
          const existing = s.deliverables.some((d) => d.participantId === spId && d.type === "profile");
          if (existing) continue; // speaker already has profile items from another session
          const types = sp?.company === "DDN" ? (["profile", "headshot"] as const) : (["profile", "headshot", "logo_full", "logo_knockout"] as const);
          for (const t of types)
            items.push(newDeliverable(ev.id, "session", session.id, t, TYPE_INFO[t].label, profileDue, "p_admin_brand", spId));
        }
        items.push(newDeliverable(ev.id, "session", session.id, "deck", "Deck", deckDue, reviewer));
        return logEntry({ ...s, sessions: [...s.sessions, session], deliverables: [...s.deliverables, ...items] }, `Added session "${session.title}"`);
      });
    },
    updateSession(id, patch) {
      update((s) => {
        const before = s.sessions.find((x) => x.id === id);
        const changes = before
          ? Object.entries(patch)
              .filter(([k, v]) => JSON.stringify(before[k as keyof Session]) !== JSON.stringify(v))
              .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.length + " speakers" : v}`)
              .join(", ")
          : "";
        return logEntry({ ...s, sessions: s.sessions.map((x) => (x.id === id ? { ...x, ...patch } : x)) }, `Changed session "${before?.title}"`, undefined, changes);
      });
    },
    addSponsorship({ sponsor, packageId, contactIds, extra }) {
      update((s) => {
        const ev = s.events[0];
        const pk = s.packages.find((p) => p.id === packageId)!;
        const sh: Sponsorship = {
          id: uid("sh"),
          eventId: ev.id,
          activityId: pk.activityId,
          packageId,
          sponsor,
          particulars: [...pk.particulars, ...(extra ? [extra] : [])],
          contactIds,
        };
        // Logos and guidelines are asked once per sponsor. Skip any the sponsor already owes from another area.
        const existing = new Set(
          s.deliverables
            .filter((d) => d.sponsorLevel && s.sponsorships.some((x) => x.id === d.ownerId && x.sponsor === sponsor))
            .map((d) => d.type)
        );
        const items = pk.deliverables
          .filter((it) => !(SPONSOR_LEVEL_TYPES.includes(it.type) && existing.has(it.type)))
          .map((it) => ({
            ...newDeliverable(ev.id, "sponsorship", sh.id, it.type, it.label, addDaysSafe(ev.startDate, -ev.defaultDeadlines[it.deadline]), "p_admin_brand", undefined, it.formats),
            sponsorLevel: SPONSOR_LEVEL_TYPES.includes(it.type),
          }));
        return logEntry({ ...s, sponsorships: [...s.sponsorships, sh], deliverables: [...s.deliverables, ...items] }, `Added sponsorship: ${sponsor}, ${pk.name}`);
      });
    },

    submit(id, content, note) {
      update((s) => {
        const d = s.deliverables.find((x) => x.id === id);
        const replacing = (d?.submissions.filter((x) => !x.isProof).length ?? 0) > 0;
        const next = patchDeliverable(s, id, (d) => ({
          ...d,
          status: "submitted",
          submissions: [...d.submissions, { id: uid("sub"), at: now(), by: me!.id, content, note }],
        }));
        return logEntry(next, replacing ? "Replaced file" : "Submitted", id, content.kind === "file" ? content.name : content.kind === "link" ? content.url : undefined);
      });
    },
    postProof(id, content, note) {
      update((s) =>
        logEntry(
          patchDeliverable(s, id, (d) => ({
            ...d,
            status: "proof_ready",
            submissions: [...d.submissions, { id: uid("sub"), at: now(), by: me!.id, content, note, isProof: true }],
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
      update((s) => logEntry(patchDeliverable(s, id, (d) => ({ ...d, dueDate: date, reopened: date >= today() ? false : d.reopened })), "Changed due date", id, date));
    },
  };

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

function addDaysSafe(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function newDeliverable(
  eventId: string,
  ownerType: Deliverable["ownerType"],
  ownerId: string,
  type: Deliverable["type"],
  label: string,
  dueDate: string,
  reviewerId: string,
  participantId?: string,
  formats?: string[]
): Deliverable {
  return { id: uid("d"), eventId, ownerType, ownerId, participantId, type, label, dueDate, status: "not_started", reviewerId, formats, submissions: [], comments: [] };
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
