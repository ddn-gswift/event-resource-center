import { addDays, SPONSOR_LEVEL_TYPES } from "./rules";
import type { Activity, AppState, Deliverable, EventRecord, Fixture, PackageItem, PackageTemplate, Session, Sponsorship } from "./types";

// Turns packages into tasks. Used by the seed, by adding sessions and sponsors,
// and by package edits.

type Ctx = Pick<AppState, "events" | "packages" | "participants" | "deliverables" | "sponsorships" | "sessions" | "activities">;
type MakeId = () => string;

export function reviewerFor(ctx: Pick<AppState, "participants">, group?: string) {
  const owner = group && ctx.participants.find((p) => p.role === "admin" && p.owns === group);
  const brand = ctx.participants.find((p) => p.role === "admin" && p.owns === "brand");
  return (owner || brand)?.id;
}

export function speakerPackageFor(ctx: Pick<AppState, "packages">, activityId: string) {
  return ctx.packages.find((p) => p.kind === "speaker" && p.activityId === activityId);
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

/** The tasks a fixture creates. */
function fixtureTasks(f: Fixture): Omit<PackageItem, "dueDate">[] {
  const base = { fixtureId: f.id, guidelines: f.guidelines, formats: f.formats };
  if (f.kind === "supply") {
    if (f.supplies === "artwork") return [{ ...base, key: `${f.id}:artwork`, type: "artwork", label: `${f.name}: artwork`, templates: f.templates }];
    if (f.supplies === "screen") return [{ ...base, key: `${f.id}:screen`, type: "demo_content", label: `${f.name}: screen setup`, formats: f.formats ?? ["pptx", "mp4", "mov"] }];
    return [{ ...base, key: `${f.id}:loop`, type: "video_loop", label: `${f.name}: video loop` }];
  }
  const out: Omit<PackageItem, "dueDate">[] = [];
  if (f.needsContent) out.push({ key: `${f.id}:content`, fixtureId: f.id, type: "content_brief", label: `${f.name}: messaging and graphics` });
  out.push({
    key: `${f.id}:proof`,
    fixtureId: f.id,
    type: "proof",
    label: f.proofParts?.length ? `${f.name}: proofs` : `${f.name}: proof`,
    guidelines: f.guidelines,
    parts: f.proofParts?.length ? f.proofParts : undefined,
  });
  return out;
}

/** A sponsor package's tasks, from its fixtures. Keeps dates already set for tasks that stay. */
export function sponsorPackageItems(ev: EventRecord, activity: Activity, fixtureIds: string[], existing: PackageItem[] = []): PackageItem[] {
  const keep = (it: Omit<PackageItem, "dueDate">): PackageItem => {
    const prev = existing.find((e) => e.key === it.key);
    return { ...it, dueDate: prev?.dueDate ?? defaultDue(ev, it.type), guidelines: prev?.guidelines ?? it.guidelines };
  };
  const items: PackageItem[] = [
    keep({ key: "brand", type: "brand_kit", label: "Brand files", slots: ["logo_full", "logo_knockout", "guidelines"] }),
    ...activity.fixtures.filter((f) => fixtureIds.includes(f.id)).flatMap((f) => fixtureTasks(f).map(keep)),
    keep({ key: "pop_request", type: "pop_form", label: "POP request", pop: true }),
    keep({ key: "pop_delivery", type: "pop_report", label: "Proof of performance", pop: true }),
  ];
  return items;
}

/** Fixtures a sponsor gets on a package: the fixed ones plus the option they picked. */
export function sponsorshipFixtures(pk: PackageTemplate | undefined, option?: string) {
  if (!pk) return [];
  return [...pk.fixtureIds, ...(pk.options?.find((o) => o.name === option)?.fixtureIds ?? [])];
}

/** Every fixture a package could use, options included. */
export function allPackageFixtures(pk: PackageTemplate) {
  return [...new Set([...pk.fixtureIds, ...(pk.options ?? []).flatMap((o) => o.fixtureIds)])];
}

/** Fixtures that would be oversold if this package (and option) were added. */
/** Two sponsorships compete for fixtures unless both are by-the-day on different days. */
function sameTime(a?: string, b?: string) {
  return !a || !b || a === b;
}

/**
 * Fixtures this package would use that are already gone: sold out, or their whole or part is sold.
 * For a package sold by the day, only sponsorships on that day count.
 */
export function inventoryConflicts(state: Pick<AppState, "activities" | "packages" | "sponsorships">, packageId: string, option?: string, ignoreSponsorshipId?: string, date?: string) {
  const pk = state.packages.find((p) => p.id === packageId);
  const act = state.activities.find((a) => a.id === pk?.activityId);
  if (!pk || !act) return [];
  const used = new Map<string, number>();
  for (const sh of state.sponsorships) {
    if (sh.id === ignoreSponsorshipId || !sameTime(sh.date, date)) continue;
    const other = state.packages.find((p) => p.id === sh.packageId);
    for (const f of sponsorshipFixtures(other, sh.option)) used.set(f, (used.get(f) ?? 0) + 1);
  }
  const busy = (id?: string) => !!id && (used.get(id) ?? 0) > 0;
  return sponsorshipFixtures(pk, option)
    .map((fid) => act.fixtures.find((f) => f.id === fid))
    .filter((f): f is Fixture => !!f && ((used.get(f.id) ?? 0) >= f.quantity || busy(f.partOf) || act.fixtures.some((g) => g.partOf === f.id && busy(g.id))));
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
    fixtureId: it.fixtureId,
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
  const pk = speakerPackageFor(ctx, session.activityId);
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

/** Tasks a sponsor's package owes: its fixtures' tasks, brand files once per sponsor, POP if tagged. */
export function sponsorshipItems(ctx: Ctx, sh: Sponsorship, nextId: MakeId): Deliverable[] {
  const pk = ctx.packages.find((p) => p.id === sh.packageId);
  const fixtures = new Set(sponsorshipFixtures(pk, sh.option));
  const items = (pk?.items ?? []).filter((it) => (!it.fixtureId || fixtures.has(it.fixtureId)) && (!it.pop || sh.requiresPop));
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
    out.push({ ...make(ctx, nextId(), { type: "sponsorship", id: sh.id }, it, brand), sponsorLevel });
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
    for (const s of ctx.sessions.filter((x) => x.activityId === pk.activityId)) run((c) => sessionItems(c, s, nextId));
  }
  return out;
}
