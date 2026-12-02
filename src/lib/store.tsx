"use client";

import * as React from "react";
import { STATE_VERSION } from "./seed";
import { supabase } from "./supabase";
import { rollUpReviews, reviewPieces, REVIEW_LABEL, rollUpParts, canEditPackage, isSuperAdmin, KIT_SLOTS, today } from "./rules";
import { deleteFile, putFile } from "./files";
import { itemsAddedByPackage, openSpaces, sessionItems, sponsorshipItems } from "./generate";
import type { Activity, UploadReview, PartStatus, Experience, AppState, Deliverable, EventRecord, KitSlot, PackageTemplate, Participant, Session, Sponsorship, Status, SubmissionContent } from "./types";

// Backed by Supabase. Actions change the state in memory first, then the
// changed records are written to their tables (see sync below). Access rules
// live in the database (supabase/schema.sql), so each person only loads what
// they may see.

/** Temporary "view as": who the switcher admin is looking at. */
const VIEW_KEY = "erc-view-as";
/** Temporary: this admin gets the "view as" switcher. */
export const SWITCHER_ADMIN_ID = "p_admin_brand";

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;
/** Personal link token: long and random, since it signs someone in. */
const newToken = () => crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
const now = () => new Date().toISOString();

interface Store {
  state: AppState;
  me: Participant | null;
  /** Signs this browser in with a personal link. */
  redeemLink: (token: string) => Promise<{ participant?: Participant; error?: string }>;
  signOut: () => Promise<void>;
  /** Set when a change didn't save. */
  saveError: string;
  reload: () => Promise<void>;
  /** Temporary view switcher. Who started switching, if anyone. */
  switchOrigin: string | null;
  canSwitch: boolean;
  switchTo: (participantId: string) => void;
  /** Super admin only. */
  canReset: boolean;
  resetDemo: () => Promise<void>;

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

// Table per collection. Each row is { id, data } with data in the app's own shape.
const TABLES = {
  events: "events",
  activities: "activities",
  experiences: "experiences",
  participants: "participants",
  sessions: "sessions",
  packages: "packages",
  sponsorships: "sponsorships",
  deliverables: "deliverables",
  log: "log_entries",
} as const;
type Collection = keyof typeof TABLES;
const COLLECTIONS = Object.keys(TABLES) as Collection[];

const empty = (): AppState => ({ version: STATE_VERSION, events: [], activities: [], experiences: [], participants: [], sessions: [], packages: [], sponsorships: [], deliverables: [], log: [], links: [] });

async function fetchAll(signedIn: boolean): Promise<AppState> {
  const next = empty();
  // Before sign-in only the event is readable (for the header).
  const wanted = signedIn ? COLLECTIONS : (["events"] as Collection[]);
  await Promise.all(
    wanted.map(async (c) => {
      const rows: { id: string; data: unknown }[] = [];
      // Supabase returns at most 1000 rows per request.
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase.from(TABLES[c]).select("id, data").order("id").range(from, from + 999);
        if (error) throw new Error(error.message);
        rows.push(...data);
        if (data.length < 1000) break;
      }
      (next[c] as unknown[]) = rows.map((r) => r.data);
    })
  );
  next.log.sort((a, b) => a.at.localeCompare(b.at));
  return next;
}

/** Writes what changed between two states. New log entries are inserted, never rewritten. */
async function push(before: AppState, after: AppState) {
  const jobs: PromiseLike<{ error: { message: string } | null }>[] = [];
  for (const c of COLLECTIONS) {
    if (before[c] === after[c]) continue;
    const table = TABLES[c];
    const old = new Map((before[c] as { id: string }[]).map((r) => [r.id, JSON.stringify(r)]));
    const now = new Map((after[c] as { id: string }[]).map((r) => [r.id, r]));
    const added = [...now.values()].filter((r) => !old.has(r.id));
    const changed = [...now.values()].filter((r) => old.has(r.id) && old.get(r.id) !== JSON.stringify(r));
    const removed = [...old.keys()].filter((id) => !now.has(id));
    if (added.length) jobs.push(supabase.from(table).insert(added.map((r) => ({ id: r.id, data: r }))));
    for (const r of changed) jobs.push(supabase.from(table).update({ data: r, updated_at: new Date().toISOString() }).eq("id", r.id));
    if (removed.length) jobs.push(supabase.from(table).delete().in("id", removed));
  }
  const results = await Promise.all(jobs);
  const failed = results.find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<AppState | null>(null);
  /** The participant this browser is signed in as. */
  const [realId, setRealId] = React.useState<string | null>(null);
  /** View as: someone else, for the switcher admin. */
  const [viewId, setViewId] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState("");
  // The last state known to match the database. Changes are written against it.
  const saved = React.useRef<AppState | null>(null);
  const pending = React.useRef(0);
  /** Links for people just added, written once the person is saved. */
  const pendingLinks = React.useRef<{ token: string; participantId: string }[]>([]);

  const load = React.useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    let pid: string | null = null;
    if (data.session) {
      const r = await supabase.rpc("me");
      pid = (r.data as string | null) ?? null;
    }
    const next = await fetchAll(!!pid);
    saved.current = next;
    setRealId(pid);
    setState(next);
    setSaveError("");
    let view: string | null = null;
    try {
      view = localStorage.getItem(VIEW_KEY);
    } catch {
      /* ignore */
    }
    setViewId(pid === SWITCHER_ADMIN_ID ? view : null);
    return { state: next, pid };
  }, []);

  React.useEffect(() => {
    // Loading from Supabase, an external system, once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load().catch((e) => {
      console.error(e);
      setSaveError("Couldn't reach the database. Check your connection and reload.");
      saved.current = empty();
      setState(empty());
    });
    // Pick up other people's changes when coming back to the tab.
    const onVisible = () => {
      if (document.visibilityState === "visible" && pending.current === 0) load().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  // Write changes to Supabase as they happen.
  React.useEffect(() => {
    const before = saved.current;
    if (!state || !before || before === state) return;
    saved.current = state;
    pending.current += 1;
    push(before, state)
      .then(async () => {
        const links = pendingLinks.current.splice(0);
        if (!links.length) return;
        const { error } = await supabase.from("access_links").insert(links.map((l) => ({ token: l.token, participant_id: l.participantId })));
        if (error) throw new Error(error.message);
      })
      .catch((e: Error) => {
        console.error(e);
        setSaveError(`A change didn't save (${e.message}). Reload to see the current data.`);
      })
      .finally(() => {
        pending.current -= 1;
      });
  }, [state]);

  const persistView = (id: string | null) => {
    setViewId(id);
    try {
      if (id) localStorage.setItem(VIEW_KEY, id);
      else localStorage.removeItem(VIEW_KEY);
    } catch {
      /* ignore */
    }
  };

  const meId = viewId ?? realId;
  const switchOrigin = viewId ? realId : null;
  const realMe = state && realId ? state.participants.find((p) => p.id === realId) ?? null : null;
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

    async redeemLink(token) {
      let { data } = await supabase.auth.getSession();
      if (!data.session) {
        const r = await supabase.auth.signInAnonymously();
        if (r.error) return { error: `Sign-in failed: ${r.error.message}` };
        data = { session: r.data.session };
      }
      if (!data.session) return { error: "Sign-in failed: no session." };
      const r = await supabase.rpc("claim_link", { link: token });
      if (r.error) return { error: `Link check failed: ${r.error.message}` };
      const pid = (r.data as string | null) ?? null;
      if (!pid) return { error: "This sign-in link isn't valid. Ask your DDN contact for a new one." };
      persistView(null);
      const loaded = await load();
      const participant = loaded.state.participants.find((p) => p.id === pid);
      return participant ? { participant } : { error: "Signed in, but your record couldn't be loaded." };
    },
    async signOut() {
      persistView(null);
      await supabase.auth.signOut();
      await load();
    },
    saveError,
    async reload() {
      await load();
    },
    switchOrigin,
    canSwitch: realId === SWITCHER_ADMIN_ID,
    switchTo(participantId) {
      persistView(participantId === realId ? null : participantId);
    },
    canReset: isSuperAdmin(realMe),
    async resetDemo() {
      const r = await supabase.rpc("reset_demo");
      if (r.error) setSaveError(r.error.message);
      await load();
    },

    addParticipant(input) {
      if (state.participants.some((p) => p.email.toLowerCase() === input.email.toLowerCase())) {
        return { error: "Someone with that email is already added." };
      }
      const participant: Participant = { ...input, id: uid("p") };
      const token = newToken();
      // The link is written after the person, who must exist for it to work.
      pendingLinks.current.push({ token, participantId: participant.id });
      update((s) =>
        logEntry(
          { ...s, participants: [...s.participants, participant] },
          `Added ${participant.name} (${participant.role.replace("_", " ")}) and sent invite`
        )
      );
      return { participant, token };
    },
    createLink(participantId) {
      const token = newToken();
      supabase
        .from("access_links")
        .insert({ token, participant_id: participantId })
        .then(({ error }) => error && setSaveError(`The sign-in link didn't save (${error.message}).`));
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
