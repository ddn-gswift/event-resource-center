"use client";

import * as React from "react";
import { buildSeed, STATE_VERSION } from "./seed";
import { rollUpReviews, reviewPieces, REVIEW_LABEL, rollUpParts, canEditPackage, isSuperAdmin, KIT_SLOTS, today } from "./rules";
import { clearFiles, deleteFile, putFile } from "./files";
import { itemsAddedByPackage, openSpaces, sessionItems, sponsorshipItems } from "./generate";
import type { Activity, UploadReview, PartStatus, Experience, AppState, Deliverable, EventRecord, KitSlot, PackageTemplate, Participant, Session, Sponsorship, Status, SubmissionContent } from "./types";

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
  updateParticipant: (id: string, patch: Partial<Omit<Participant, "id">>) => { error?: string };
  /** Returns why they can't be removed, or null when they were. */
  removeParticipant: (id: string) => string | null;
  setSponsorLiaison: (sponsor: string, liaisonId?: string) => void;

  addSession: (s: Omit<Session, "id" | "eventId">) => void;
  updateSession: (id: string, patch: Partial<Session>) => void;
  addSponsorship: (input: { sponsor: string; packageId: string; contactIds: string[]; extra?: string; requiresPop?: boolean; spaceId?: string; liaisonId?: string; date?: string; priority?: boolean }) => { error?: string };
  setPriority: (sponsorshipId: string, on: boolean) => void;
  removeSponsorship: (id: string) => void;
  setRequiresPop: (sponsor: string, on: boolean) => void;

  submit: (deliverableId: string, content: SubmissionContent, note?: string, slot?: KitSlot, file?: File) => void;
  deleteSubmission: (deliverableId: string, submissionId: string) => void;
  savePackage: (pk: PackageTemplate) => void;
  setWrapped: (wrapped: boolean) => void;
  /** Super admin only: event details, activity locations, agenda blocks. */
  updateEvent: (patch: Partial<Pick<EventRecord, "name" | "venue" | "startDate" | "endDate" | "timeZone" | "imageDisclaimer">>) => void;
  saveExperience: (activity: Experience) => void;
  /** Super admin: an activity (Convergence, After Dark) and its venue. */
  saveActivity: (activity: Activity) => void;
  /** Returns why it can't be deleted, or null when it was. */
  deleteActivity: (id: string) => string | null;
  /** Returns why it can't be deleted, or null when it was. */
  deleteExperience: (id: string) => string | null;
  deliverPop: (deliverableId: string) => void;
  postProof: (deliverableId: string, content: SubmissionContent, note?: string, file?: File, part?: string) => void;
  setPartStatus: (deliverableId: string, part: string, status: PartStatus, comment?: string) => void;
  /** DDN approves or sends back one upload. The task status follows. */
  reviewUpload: (deliverableId: string, submissionId: string, status: UploadReview["status"], note?: string) => void;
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
    updateParticipant(id, patch) {
      if (patch.email && state.participants.some((p) => p.id !== id && p.email.toLowerCase() === patch.email!.toLowerCase())) return { error: "Someone else already has that email." };
      update((s) => logEntry({ ...s, participants: s.participants.map((p) => (p.id === id ? { ...p, ...patch } : p)) }, `Edited ${patch.name ?? personName(s, id)}`));
      return {};
    },
    removeParticipant(id) {
      const p = state.participants.find((x) => x.id === id);
      if (!p) return null;
      if (id === me?.id) return "You can't remove yourself.";
      const soloSessions = state.sessions.filter((x) => x.speakerIds.length === 1 && x.speakerIds[0] === id);
      if (soloSessions.length) return `${p.name} is the only speaker on "${soloSessions[0].title}". Add another speaker or move the session first.`;
      const soloSponsors = state.sponsorships.filter((x) => x.contactIds.length === 1 && x.contactIds[0] === id);
      if (soloSponsors.length) return `${p.name} is the only contact for ${soloSponsors[0].sponsor}. Add another contact first.`;
      update((s) =>
        logEntry(
          {
            ...s,
            participants: s.participants.filter((x) => x.id !== id).map((x) => (x.liaisonId === id ? { ...x, liaisonId: undefined } : x)),
            sessions: s.sessions.map((x) => ({ ...x, speakerIds: x.speakerIds.filter((y) => y !== id) })),
            sponsorships: s.sponsorships.map((x) => ({ ...x, contactIds: x.contactIds.filter((y) => y !== id), liaisonId: x.liaisonId === id ? undefined : x.liaisonId })),
            // Their own tasks (a speaker profile) go with them. Reviews they held fall back to the default reviewer.
            deliverables: s.deliverables.filter((d) => d.participantId !== id).map((d) => (d.reviewerId === id ? { ...d, reviewerId: undefined } : d)),
          },
          `Removed ${p.name}`
        )
      );
      return null;
    },
    setSponsorLiaison(sponsor, liaisonId) {
      update((s) => logEntry({ ...s, sponsorships: s.sponsorships.map((x) => (x.sponsor === sponsor ? { ...x, liaisonId } : x)) }, `${sponsor} liaison: ${personName(s, liaisonId) || "default"}`));
    },
    updateSession(id, patch) {
      update((s) => {
        const before = s.sessions.find((x) => x.id === id);
        let deliverables = s.deliverables;
        if (before && patch.requiresPop !== undefined && !!patch.requiresPop !== !!before.requiresPop) {
          const after = { ...before, ...patch };
          deliverables = patch.requiresPop
            ? [...deliverables, ...sessionItems({ ...s, sessions: s.sessions.map((x) => (x.id === id ? after : x)) }, after, () => uid("d"))]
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
    addSponsorship({ sponsor, packageId, contactIds, extra, requiresPop, spaceId, liaisonId, date, priority }) {
      const pkg = state.packages.find((p) => p.id === packageId);
      if (pkg?.perDay && !date) return { error: "Pick the day." };
      const avail = openSpaces(state, packageId, pkg?.perDay ? date : undefined);
      if (!avail.open) return { error: pkg?.perDay ? "That's sold out for that day." : "That's sold out." };
      if (pkg?.takes === "pick" && !avail.spaces.some((x) => x.id === spaceId)) return { error: "Pick an open space." };
      update((s) => {
        const pk = s.packages.find((p) => p.id === packageId)!;
        // A sponsor's POP tag covers all its packages, so a new package follows the existing one.
        const existing = s.sponsorships.find((x) => x.sponsor === sponsor);
        const pop = existing ? !!existing.requiresPop : !!requiresPop;
        const sh: Sponsorship = { id: uid("sh"), eventId: s.events[0].id, experienceId: pk.experienceId, packageId, sponsor, spaceId: pk.takes === "pick" ? spaceId : undefined, priority: priority || undefined, date: pk.perDay ? date : undefined, particulars: extra ? [extra] : [], contactIds, requiresPop: pop, liaisonId: existing ? existing.liaisonId : liaisonId };
        const items = sponsorshipItems({ ...s, sponsorships: [...s.sponsorships, sh] }, sh, () => uid("d"));
        return logEntry({ ...s, sponsorships: [...s.sponsorships, sh], deliverables: [...s.deliverables, ...items] }, `Added ${sponsor}: ${sponsorshipName(s, pk.name, { spaceId, packageId, date: pk.perDay ? date : undefined })}`);
      });
      return {};
    },
    removeSponsorship(id) {
      update((s) => {
        const sh = s.sponsorships.find((x) => x.id === id);
        const pk = s.packages.find((p) => p.id === sh?.packageId);
        // Brand files belong to the sponsor; keep them if the sponsor has another package.
        const others = s.sponsorships.filter((x) => x.sponsor === sh?.sponsor && x.id !== id);
        const deliverables = s.deliverables
          .map((d) => (d.ownerId === id && d.sponsorLevel && others.length ? { ...d, ownerId: others[0].id } : d))
          .filter((d) => d.ownerId !== id);
        return logEntry({ ...s, sponsorships: s.sponsorships.filter((x) => x.id !== id), deliverables }, `Removed ${sh?.sponsor}: ${pk?.name}`);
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
          for (const sh of mine) deliverables = [...deliverables, ...sponsorshipItems({ ...s, sponsorships, deliverables }, { ...sh, requiresPop: on }, () => uid("d"))];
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
        // Date changes reach tasks already created from this package, unless someone moved that task by hand.
        const owners = new Set(pk.kind === "sponsor" ? s.sponsorships.filter((x) => x.packageId === pk.id).map((x) => x.id) : s.sessions.filter((x) => x.experienceId === pk.experienceId).map((x) => x.id));
        const moved = s.deliverables.map((d) => {
          const it = pk.items.find((i) => i.key === d.itemKey);
          return it && owners.has(d.ownerId) && !d.dueOverridden && d.dueDate !== it.dueDate ? { ...d, dueDate: it.dueDate } : d;
        });
        return logEntry(
          { ...next, deliverables: [...moved, ...added] },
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
    saveExperience(activity) {
      if (!isSuperAdmin(me)) return;
      update((s) => {
        const exists = s.experiences.some((a) => a.id === activity.id);
        return logEntry(
          { ...s, experiences: exists ? s.experiences.map((a) => (a.id === activity.id ? activity : a)) : [...s.experiences, activity] },
          `${exists ? "Changed" : "Added"} experience "${activity.name}"`
        );
      });
    },
    setPriority(id, on) {
      update((s) => {
        const sh = s.sponsorships.find((x) => x.id === id);
        return logEntry({ ...s, sponsorships: s.sponsorships.map((x) => (x.id === id ? { ...x, priority: on || undefined } : x)) }, `${sh?.sponsor}: priority placement ${on ? "on" : "off"}`);
      });
    },
    saveActivity(activity) {
      if (!isSuperAdmin(me)) return;
      update((s) => {
        const exists = s.activities.some((a) => a.id === activity.id);
        return logEntry({ ...s, activities: exists ? s.activities.map((a) => (a.id === activity.id ? activity : a)) : [...s.activities, activity] }, `${exists ? "Changed" : "Added"} activity "${activity.name}"`);
      });
    },
    deleteActivity(id) {
      if (!isSuperAdmin(me)) return "Only super admins can delete activities.";
      const a = state.activities.find((x) => x.id === id);
      const n = state.experiences.filter((x) => x.activityId === id).length;
      if (n) return `${a?.name} still has ${n} experience${n === 1 ? "" : "s"}. Move or delete them first.`;
      update((s) => logEntry({ ...s, activities: s.activities.filter((x) => x.id !== id) }, `Deleted activity "${a?.name}"`));
      return null;
    },
    deleteExperience(id) {
      if (!isSuperAdmin(me)) return "Only super admins can delete experiences.";
      const a = state.experiences.find((x) => x.id === id);
      const sessions = state.sessions.filter((x) => x.experienceId === id).length;
      const sponsors = state.sponsorships.filter((x) => x.experienceId === id).length;
      if (sessions || sponsors) return `${a?.name} still has ${[sessions && `${sessions} session${sessions === 1 ? "" : "s"}`, sponsors && `${sponsors} sponsor${sponsors === 1 ? "" : "s"}`].filter(Boolean).join(" and ")}. Move or remove them first.`;
      update((s) => logEntry({ ...s, experiences: s.experiences.filter((x) => x.id !== id), packages: s.packages.filter((p) => p.experienceId !== id) }, `Deleted experience "${a?.name}"`));
      return null;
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
        // Status follows from what's in and how DDN reviewed it. A new upload replaces the reviewed one. POP files are sent separately.
        const status: Status = d.type === "pop_report" ? d.status : rollUpReviews({ ...d, submissions });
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
          status = rollUpReviews({ ...d, submissions });
        }
        const name = gone?.content.kind === "file" ? gone.content.name : gone?.content.kind === "link" ? gone.content.url : undefined;
        return logEntry(patchDeliverable(s, id, (x) => ({ ...x, submissions, status })), "Deleted file", id, name);
      });
    },
    postProof(id, content, note, file, part) {
      const subId = uid("sub");
      if (file) putFile(subId, file);
      update((s) =>
        logEntry(
          patchDeliverable(s, id, (d) => {
            const partStatus = part ? { ...d.partStatus, [part]: "proof_ready" as const } : d.partStatus;
            return {
              ...d,
              partStatus,
              status: part && d.parts ? rollUpParts(d.parts, partStatus ?? {}) : "proof_ready",
              submissions: [...d.submissions, { id: subId, at: now(), by: me!.id, content, note, isProof: true, part }],
            };
          }),
          part ? `Posted proof: ${part}` : "Posted proof",
          id,
          content.kind === "file" ? content.name : undefined
        )
      );
    },
    reviewUpload(id, subId, status, note) {
      update((s) => {
        const d = s.deliverables.find((x) => x.id === id)!;
        const piece = reviewPieces(d).find((p) => p.sub?.id === subId);
        const submissions = d.submissions.map((x) => (x.id === subId ? { ...x, review: { status, note, by: me!.id, at: now() } } : x));
        const nextStatus = rollUpReviews({ ...d, submissions });
        // Sent back after the due date: open it again so they can fix it.
        const reopened = d.reopened || (nextStatus === "changes_requested" && today() > d.dueDate);
        const comments = note ? [...d.comments, { id: uid("c"), at: now(), by: me!.id, text: `${piece?.label ?? "Upload"}: ${note}` }] : d.comments;
        const next = patchDeliverable(s, id, (x) => ({ ...x, submissions, status: nextStatus, reopened, comments }));
        return logEntry(next, `${piece?.label ?? "Upload"}: ${REVIEW_LABEL[status].toLowerCase()}`, id, note);
      });
    },
    setPartStatus(id, part, status, comment) {
      update((s) =>
        logEntry(
          patchDeliverable(s, id, (d) => {
            const partStatus = { ...d.partStatus, [part]: status };
            return {
              ...d,
              partStatus,
              status: rollUpParts(d.parts ?? [], partStatus),
              comments: comment ? [...d.comments, { id: uid("c"), at: now(), by: me!.id, text: `${part}: ${comment}` }] : d.comments,
            };
          }),
          `${part}: ${status === "approved" ? "approved" : status === "changes_requested" ? "changes requested" : "proof ready"}`,
          id,
          comment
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
    const act = state.experiences.find((a) => a.id === s?.experienceId);
    const person = d.participantId
      ? state.participants.find((p) => p.id === d.participantId)
      : state.participants.find((p) => p.id === s?.speakerIds[0]);
    return { who: person ? `${person.name}, ${person.company}` : "Unassigned", what: s?.title ?? "", activity: act?.name ?? "" };
  }
  const sh = state.sponsorships.find((x) => x.id === d.ownerId);
  if (d.sponsorLevel) return { who: sh?.sponsor ?? "", what: d.label, activity: "All packages" };
  const act = state.experiences.find((a) => a.id === sh?.experienceId);
  const pk = state.packages.find((p) => p.id === sh?.packageId);
  return { who: sh?.sponsor ?? "", what: sponsorshipName(state, pk?.name ?? "", sh), activity: act?.name ?? "" };
}

/** The activity an experience belongs to, for its name and venue. */
export function activityOf(state: Pick<AppState, "activities">, exp?: { activityId: string }) {
  return state.activities.find((a) => a.id === exp?.activityId);
}

/** "Demo Zone Half Takeover, Left Station, Tue, Dec 29" */
export function sponsorshipName(state: Pick<AppState, "experiences" | "packages">, packageName: string, sh?: { spaceId?: string; date?: string; packageId?: string }) {
  const pk = sh?.packageId ? state.packages.find((p) => p.id === sh.packageId) : undefined;
  // Only name the space when the package had a choice of spaces.
  const choice = !pk || (pk.spaceIds?.length ?? 0) > 1;
  const space = sh?.spaceId && choice ? state.experiences.flatMap((a) => a.spaces).find((x) => x.id === sh.spaceId) : undefined;
  const day = sh?.date ? new Date(`${sh.date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }) : "";
  // A pooled space ("Tables") adds nothing to the name; a named one ("Floor 3") does.
  return [packageName, space && space.count === 1 ? space.name : "", day].filter(Boolean).join(", ");
}

/** A speaker's DDN liaison: whoever is set, or the admin who owns their speaker group. */
export function speakerLiaison(state: AppState, p: Participant): Participant | undefined {
  const admins = state.participants.filter((x) => x.role === "admin");
  return admins.find((a) => a.id === p.liaisonId) ?? admins.find((a) => a.owns === p.group);
}

/** A sponsor's DDN liaison: whoever is set on their packages, or the first sponsors admin. */
export function sponsorLiaison(state: AppState, sponsor: string): Participant | undefined {
  const admins = state.participants.filter((x) => x.role === "admin");
  const set = state.sponsorships.find((x) => x.sponsor === sponsor && x.liaisonId)?.liaisonId;
  return admins.find((a) => a.id === set) ?? admins.find((a) => a.adminType === "sponsors");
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
