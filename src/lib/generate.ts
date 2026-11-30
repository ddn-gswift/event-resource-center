import { SPONSOR_LEVEL_TYPES, addDays } from "./rules";
import type { AppState, Deliverable, PackageItem, PackageTemplate, Session, Sponsorship } from "./types";

// One place that turns packages into deliverables, used by the seed, by adding
// sessions and sponsorships, and by package edits.

type Ctx = Pick<AppState, "events" | "packages" | "participants" | "deliverables" | "sponsorships" | "sessions">;
type MakeId = () => string;

export function reviewerFor(ctx: Pick<AppState, "participants">, group?: string) {
  const owner = group && ctx.participants.find((p) => p.role === "admin" && p.owns === group);
  const brand = ctx.participants.find((p) => p.role === "admin" && p.owns === "brand");
  return (owner || brand)?.id;
}

export function speakerPackageFor(ctx: Pick<AppState, "packages">, activityId: string) {
  return ctx.packages.find((p) => p.kind === "speaker" && p.activityId === activityId);
}

function make(ctx: Ctx, id: string, owner: { type: Deliverable["ownerType"]; id: string }, it: PackageItem, reviewerId?: string, participantId?: string): Deliverable {
  const ev = ctx.events[0];
  return {
    id,
    eventId: ev.id,
    ownerType: owner.type,
    ownerId: owner.id,
    participantId,
    type: it.type,
    label: it.label,
    deadline: it.deadline,
    dueDate: it.deadline === "pop_delivery" ? addDays(ev.endDate, ev.defaultDeadlines.pop_delivery) : addDays(ev.startDate, -ev.defaultDeadlines[it.deadline]),
    status: "not_started",
    reviewerId,
    formats: it.formats,
    note: it.note,
    slots: it.slots,
    guidelines: it.guidelines,
    submissions: [],
    comments: [],
  };
}

/** Items a session owes, from its activity's speaker package. Per-speaker items are owed once per speaker, across sessions. */
export function sessionItems(ctx: Ctx, session: Session, nextId: MakeId, onlyItems?: PackageItem[]): Deliverable[] {
  const pk = speakerPackageFor(ctx, session.activityId);
  const base = onlyItems ?? pk?.deliverables ?? [{ type: "deck", label: "Presentation", deadline: "deck", per: "session" } as PackageItem];
  const items = session.requiresPop && !onlyItems ? [...base, ...POP_ITEMS] : base;
  const brand = reviewerFor(ctx);
  const lead = ctx.participants.find((p) => p.id === session.speakerIds[0]);
  const out: Deliverable[] = [];
  const has = (pred: (d: Deliverable) => boolean) => ctx.deliverables.some(pred) || out.some(pred);
  for (const it of items) {
    if ((it.per ?? "speaker") === "session") {
      if (!has((d) => d.ownerId === session.id && d.label === it.label))
        out.push(make(ctx, nextId(), { type: "session", id: session.id }, it, it.type === "deck" ? reviewerFor(ctx, lead?.group) : brand));
      continue;
    }
    for (const spId of session.speakerIds) {
      const sp = ctx.participants.find((p) => p.id === spId);
      if (it.externalOnly && sp?.company === "DDN") continue;
      if (has((d) => d.participantId === spId && d.label === it.label)) continue;
      // DDN speakers don't send company logos.
      const slots = sp?.company === "DDN" ? it.slots?.filter((sl) => sl !== "logo_full" && sl !== "logo_knockout") : it.slots;
      out.push(make(ctx, nextId(), { type: "session", id: session.id }, { ...it, slots }, brand, spId));
    }
  }
  return out;
}

/** Added to each package of a sponsor tagged "requires POP", and to sessions that need it: a request before the show, a delivery after. */
export const POP_ITEMS: PackageItem[] = [
  {
    type: "pop_form",
    label: "POP request",
    deadline: "pop",
    per: "session",
    guidelines: [
      "One or two lines is usually enough. For example: a wide shot of the station with visitors, and a close-up of the panel.",
      "Some partners need proof of something exact, like a slide being shown or a line being said on stage. Paste the exact slide name or wording so we capture it.",
    ],
  },
  { type: "pop_report", label: "Proof of performance", deadline: "pop_delivery", per: "session" },
];

/** Items a sponsorship owes. Brand files and POP are owed once per sponsor, across areas. */
export function sponsorshipItems(ctx: Ctx, sh: Sponsorship, nextId: MakeId, onlyItems?: PackageItem[]): Deliverable[] {
  const pk = ctx.packages.find((p) => p.id === sh.packageId);
  const base = onlyItems ?? (pk?.deliverables ?? []).filter((it) => it.type !== "pop_form" && it.type !== "pop_report");
  const items = sh.requiresPop && !onlyItems ? [...base, ...POP_ITEMS] : base;
  const brand = reviewerFor(ctx);
  const sameSponsor = new Set(ctx.sponsorships.filter((x) => x.sponsor === sh.sponsor).map((x) => x.id));
  sameSponsor.add(sh.id);
  const out: Deliverable[] = [];
  for (const it of items) {
    const sponsorLevel = SPONSOR_LEVEL_TYPES.includes(it.type);
    const exists = [...ctx.deliverables, ...out].some((d) =>
      sponsorLevel ? d.sponsorLevel && sameSponsor.has(d.ownerId) && d.type === it.type : d.ownerId === sh.id && d.label === it.label
    );
    if (exists) continue;
    out.push({ ...make(ctx, nextId(), { type: "sponsorship", id: sh.id }, it, brand), sponsorLevel });
  }
  return out;
}

/** After a package edit: items it now lists that existing owners don't have yet. Removed items are left in place. */
export function itemsAddedByPackage(ctx: Ctx, pk: PackageTemplate, nextId: MakeId): Deliverable[] {
  const out: Deliverable[] = [];
  const run = (fn: (c: Ctx) => Deliverable[]) => out.push(...fn({ ...ctx, deliverables: [...ctx.deliverables, ...out] }));
  if (pk.kind === "sponsor") {
    for (const sh of ctx.sponsorships.filter((s) => s.packageId === pk.id)) run((c) => sponsorshipItems(c, sh, nextId, pk.deliverables));
  } else {
    for (const s of ctx.sessions.filter((x) => x.activityId === pk.activityId)) run((c) => sessionItems(c, s, nextId, pk.deliverables));
  }
  return out;
}
