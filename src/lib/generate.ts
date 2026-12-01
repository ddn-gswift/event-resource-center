import { addDays, SPONSOR_LEVEL_TYPES } from "./rules";
import type { AppState, Deliverable, EventRecord, PackageItem, PackageTemplate, Session, Space, Sponsorship } from "./types";

// Turns packages into tasks. Used by the seed, by adding sessions and sponsors,
// and by package edits.

type Ctx = Pick<AppState, "events" | "packages" | "participants" | "deliverables" | "sponsorships" | "sessions" | "experiences">;
type MakeId = () => string;

export function reviewerFor(ctx: Pick<AppState, "participants">, group?: string) {
  const owner = group && ctx.participants.find((p) => p.role === "admin" && p.owns === group);
  const brand = ctx.participants.find((p) => p.role === "admin" && p.owns === "brand");
  return (owner || brand)?.id;
}

export function speakerPackageFor(ctx: Pick<AppState, "packages">, experienceId: string) {
  return ctx.packages.find((p) => p.kind === "speaker" && p.experienceId === experienceId);
}

/** Starting due dates for new tasks, by type. Changed per package after that. */
export function defaultDue(ev: EventRecord, type: PackageItem["type"]) {
  const before: Partial<Record<PackageItem["type"], number>> = {
    brand_kit: 28,
    artwork: 28,
    content_brief: 24,
    proof: 21,
    profile: 14,
    pop_form: 14,
    video_loop: 10,
    demo_content: 10,
    deck: 7,
  };
  if (type === "pop_report") return addDays(ev.endDate, 14);
  return addDays(ev.startDate, -(before[type] ?? 14));
}

/** Task types a sponsor package can include, with their default names. */
export const SPONSOR_TASKS: { type: PackageItem["type"]; label: string; hint: string }[] = [
  { type: "artwork", label: "Artwork", hint: "They send a print file. Add the template they start from." },
  { type: "video_loop", label: "Video loop", hint: "They send a loop for our screens." },
  { type: "demo_content", label: "Screen setup", hint: "They choose a loop, their own laptop, or our Mac mini." },
  { type: "content_brief", label: "Messaging and graphics", hint: "They tell us what it should say, for something we make." },
  { type: "proof", label: "Proof", hint: "We make it and they approve. Can be split into pieces." },
];

/** Every sponsor package: brand files first, its own tasks, then POP. Keeps dates already set. */
export function sponsorPackageItems(ev: EventRecord, tasks: PackageItem[], existing: PackageItem[] = []): PackageItem[] {
  const keep = (it: Omit<PackageItem, "dueDate"> & { dueDate?: string }): PackageItem => {
    const prev = existing.find((e) => e.key === it.key);
    return { ...prev, ...it, dueDate: prev?.dueDate ?? it.dueDate ?? defaultDue(ev, it.type) } as PackageItem;
  };
  return [
    keep({ key: "brand", type: "brand_kit", label: "Brand files", slots: ["logo_full", "logo_knockout", "guidelines"] }),
    ...tasks.filter((t) => !["brand", "pop_request", "pop_delivery"].includes(t.key)),
    keep({ key: "pop_request", type: "pop_form", label: "POP request", pop: true }),
    keep({ key: "pop_delivery", type: "pop_report", label: "Proof of performance", pop: true }),
  ];
}

/** Two sponsorships compete for space unless both are by-the-day on different days. */
function sameTime(a?: string, b?: string) {
  return !a || !b || a === b;
}

/** The spaces a sponsorship holds. */
export function heldSpaces(state: Pick<AppState, "experiences" | "packages">, sh: Pick<Sponsorship, "packageId" | "spaceId">) {
  const pk = state.packages.find((p) => p.id === sh.packageId);
  const act = state.experiences.find((a) => a.id === pk?.experienceId);
  if (!pk || !act) return [];
  if (pk.takes === "all") return act.spaces.map((x) => x.id);
  if (pk.takes === "pick" && sh.spaceId) return [sh.spaceId];
  return [];
}

/** How many of each space are taken at an activity, on a day (or for the whole event). */
export function spaceUse(state: Pick<AppState, "experiences" | "packages" | "sponsorships">, experienceId: string, date?: string, ignoreSponsorshipId?: string) {
  const used = new Map<string, number>();
  for (const sh of state.sponsorships) {
    if (sh.experienceId !== experienceId || sh.id === ignoreSponsorshipId || !sameTime(sh.date, date)) continue;
    for (const id of heldSpaces(state, sh)) used.set(id, (used.get(id) ?? 0) + 1);
  }
  return used;
}

/** Spaces this package could still go into on that day. Empty means sold out. For "none", always open. */
export function openSpaces(state: Pick<AppState, "experiences" | "packages" | "sponsorships">, packageId: string, date?: string) {
  const pk = state.packages.find((p) => p.id === packageId);
  const act = state.experiences.find((a) => a.id === pk?.experienceId);
  if (!pk || !act) return { open: false, spaces: [] as Space[] };
  if (!pk.takes || pk.takes === "none") return { open: true, spaces: [] as Space[] };
  const used = spaceUse(state, act.id, date);
  const free = (x: Space) => (used.get(x.id) ?? 0) < x.count;
  if (pk.takes === "all") return { open: act.spaces.length > 0 && act.spaces.every((x) => (used.get(x.id) ?? 0) === 0), spaces: [] as Space[] };
  const spaces = act.spaces.filter((x) => (pk.spaceIds ?? []).includes(x.id) && free(x));
  return { open: spaces.length > 0, spaces };
}

function make(ctx: Ctx, id: string, owner: { type: Deliverable["ownerType"]; id: string }, it: PackageItem, reviewerId?: string, participantId?: string): Deliverable {
  return {
    id,
    eventId: ctx.events[0].id,
    ownerType: owner.type,
    ownerId: owner.id,
    participantId,
    type: it.type,
    label: it.label,
    dueDate: it.dueDate,
    itemKey: it.key,
    status: "not_started",
    reviewerId,
    formats: it.formats,
    slots: it.slots,
    parts: it.parts,
    guidelines: it.guidelines,
    templates: it.templates,
    submissions: [],
    comments: [],
  };
}

/** Tasks a session owes, from its activity's speaker package. Per-speaker tasks are owed once per speaker. */
export function sessionItems(ctx: Ctx, session: Session, nextId: MakeId): Deliverable[] {
  const pk = speakerPackageFor(ctx, session.experienceId);
  const items = (pk?.items ?? []).filter((it) => !it.pop || session.requiresPop);
  const brand = reviewerFor(ctx);
  const lead = ctx.participants.find((p) => p.id === session.speakerIds[0]);
  const out: Deliverable[] = [];
  const has = (pred: (d: Deliverable) => boolean) => ctx.deliverables.some(pred) || out.some(pred);
  for (const it of items) {
    if ((it.per ?? "speaker") === "session") {
      if (!has((d) => d.ownerId === session.id && d.itemKey === it.key))
        out.push(make(ctx, nextId(), { type: "session", id: session.id }, it, it.type === "deck" ? reviewerFor(ctx, lead?.group) : brand));
      continue;
    }
    for (const spId of session.speakerIds) {
      const sp = ctx.participants.find((p) => p.id === spId);
      if (it.externalOnly && sp?.company === "DDN") continue;
      if (has((d) => d.participantId === spId && d.itemKey === it.key)) continue;
      // DDN speakers don't send company logos.
      const slots = sp?.company === "DDN" ? it.slots?.filter((sl) => sl !== "logo_full" && sl !== "logo_knockout") : it.slots;
      out.push(make(ctx, nextId(), { type: "session", id: session.id }, { ...it, slots }, brand, spId));
    }
  }
  return out;
}

/** Tasks a sponsor's package owes: its own tasks (with the template for their space), brand files once per sponsor, POP if tagged. */
export function sponsorshipItems(ctx: Ctx, sh: Sponsorship, nextId: MakeId): Deliverable[] {
  const pk = ctx.packages.find((p) => p.id === sh.packageId);
  const items = (pk?.items ?? []).filter((it) => !it.pop || sh.requiresPop);
  const brand = reviewerFor(ctx);
  const sameSponsor = new Set(ctx.sponsorships.filter((x) => x.sponsor === sh.sponsor).map((x) => x.id));
  sameSponsor.add(sh.id);
  const out: Deliverable[] = [];
  for (const it of items) {
    const sponsorLevel = SPONSOR_LEVEL_TYPES.includes(it.type);
    const exists = [...ctx.deliverables, ...out].some((d) =>
      sponsorLevel ? d.sponsorLevel && sameSponsor.has(d.ownerId) && d.type === it.type : d.ownerId === sh.id && d.itemKey === it.key
    );
    if (exists) continue;
    const templates = (sh.spaceId && it.spaceTemplates?.[sh.spaceId]) || it.templates;
    out.push({ ...make(ctx, nextId(), { type: "sponsorship", id: sh.id }, { ...it, templates }, brand), sponsorLevel });
  }
  return out;
}

/** After a package edit: tasks it now lists that existing sponsors or sessions don't have yet. */
export function itemsAddedByPackage(ctx: Ctx, pk: PackageTemplate, nextId: MakeId): Deliverable[] {
  const out: Deliverable[] = [];
  const run = (fn: (c: Ctx) => Deliverable[]) => out.push(...fn({ ...ctx, deliverables: [...ctx.deliverables, ...out] }));
  if (pk.kind === "sponsor") {
    for (const sh of ctx.sponsorships.filter((s) => s.packageId === pk.id)) run((c) => sponsorshipItems(c, sh, nextId));
  } else {
    for (const s of ctx.sessions.filter((x) => x.experienceId === pk.experienceId)) run((c) => sessionItems(c, s, nextId));
  }
  return out;
}
