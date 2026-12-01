import type { Submission, UploadReview, PartStatus, Deliverable, DeliverableType, FileMeta, KitSlot, PackageTemplate, Participant, Status } from "./types";

// ---------- Dates (YYYY-MM-DD strings, compared lexically) ----------

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
/** Short zone name for a date, like "CST" or "PDT". */
export function tzAbbrev(timeZone: string, date?: string) {
  try {
    const d = date ? new Date(`${date}T12:00:00`) : new Date();
    return new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" }).formatToParts(d).find((p) => p.type === "timeZoneName")?.value ?? timeZone;
  } catch {
    return timeZone;
  }
}

/** Every IANA zone the browser knows, labelled with its UTC offset and sorted west to east. */
export function timeZoneOptions(): { value: string; label: string }[] {
  const zones: string[] = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? ["America/Los_Angeles", "America/Denver", "America/Chicago", "America/New_York", "Europe/London", "Europe/Paris", "Asia/Singapore", "Asia/Tokyo"];
  const now = new Date();
  const offset = (tz: string) => {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "longOffset" }).formatToParts(now).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
    const m = part.match(/GMT([+-])(\d{2}):?(\d{2})?/);
    return { text: part.replace("GMT", "UTC").replace(/^UTC$/, "UTC+00:00"), minutes: m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0)) : 0 };
  };
  return zones
    .map((z) => ({ z, o: offset(z) }))
    .sort((a, b) => a.o.minutes - b.o.minutes || a.z.localeCompare(b.z))
    .map(({ z, o }) => ({ value: z, label: `(${o.text}) ${z.replace(/_/g, " ").replace(/\//g, " / ")}` }));
}

export function today(): string {
  return toISODate(new Date());
}
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return toISODate(new Date(y, m - 1, d + n));
}
export function daysBetween(from: string, to: string): number {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}
export function formatDate(date: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", opts);
}
export function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, "0")}${suffix}`;
}
export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
export function dueLabel(due: string): string {
  const n = daysBetween(today(), due);
  if (n === 0) return "Due today";
  if (n === 1) return "Due tomorrow";
  if (n > 1) return `Due in ${n} days`;
  if (n === -1) return "1 day overdue";
  return `${-n} days overdue`;
}

// ---------- Deliverable types ----------

export interface TypeInfo {
  label: string;
  input: "file" | "file_or_link" | "form" | "proof" | "kit" | "pop_delivery" | "demo_choice" | "content";
  /** Allowed extensions, lower case, no dot. */
  formats: string[];
  maxBytes: number;
  rules: string;
}

const MB = 1024 * 1024;
export const HEADSHOT_MIN = 2048;
export const LOGO_PNG_MIN_LONG_EDGE = 2048;

export const TYPE_INFO: Record<DeliverableType, TypeInfo> = {
  brand_kit: {
    label: "Brand files",
    input: "kit",
    formats: [],
    maxBytes: 0,
    rules: "Full color logo, white logo and brand guidelines. Each file is checked when you upload it.",
  },
  profile: {
    label: "Speaker profile",
    input: "kit",
    formats: [],
    maxBytes: 0,
    rules: "Your name and title as they should appear on screen, plus a headshot and your company logos.",
  },
  content_brief: {
    label: "Messaging and graphics",
    input: "content",
    formats: ["pdf", "png", "jpg", "jpeg", "svg", "ai", "eps", "psd", "pptx", "docx"],
    maxBytes: 500 * MB,
    rules: "The messaging and any graphics we need to build this for you. Your logos come from your brand files.",
  },
  demo_content: {
    label: "Screen setup",
    input: "demo_choice",
    formats: ["pptx", "mp4", "mov"],
    maxBytes: 4096 * MB,
    rules: "Bring your own laptop, or send us a loop to play on the demo zone screen.",
  },
  logo_full: {
    label: "Logo, full color",
    input: "file",
    formats: ["svg", "ai", "eps", "png"],
    maxBytes: 100 * MB,
    rules: `SVG, AI or EPS preferred. PNG works at ${LOGO_PNG_MIN_LONG_EDGE}px or more on the longest edge, with a transparent background.`,
  },
  logo_knockout: {
    label: "Logo, white",
    input: "file",
    formats: ["svg", "ai", "eps", "png"],
    maxBytes: 100 * MB,
    rules: `All white, for dark backgrounds. SVG, AI or EPS preferred. PNG works at ${LOGO_PNG_MIN_LONG_EDGE}px or more on the longest edge, with a transparent background.`,
  },
  headshot: {
    label: "Headshot",
    input: "file",
    formats: ["jpg", "jpeg", "png"],
    maxBytes: 50 * MB,
    rules: `JPG or PNG, at least ${HEADSHOT_MIN} x ${HEADSHOT_MIN}px.`,
  },
  deck: {
    label: "Presentation",
    input: "file",
    formats: ["pptx", "ppt"],
    maxBytes: 500 * MB,
    rules: "PowerPoint only (PPTX or PPT). You can replace it up to the due date.",
  },
  brand_guidelines: { label: "Brand guidelines", input: "file_or_link", formats: ["pdf"], maxBytes: 200 * MB, rules: "PDF, or a link." },
  video_loop: {
    label: "Video loop",
    input: "file_or_link",
    formats: ["mp4", "mov"],
    maxBytes: 4096 * MB,
    rules: "MP4 or MOV, no audio. Send big files as a link (Suite, Box, Drive).",
  },
  artwork: { label: "Artwork files", input: "file_or_link", formats: ["pdf", "ai", "eps", "psd", "tif", "tiff"], maxBytes: 2048 * MB, rules: "Print-ready PDF, AI, EPS, PSD or TIFF. Send big files as a link." },
  proof: { label: "Proof approval", input: "proof", formats: ["pdf", "png", "jpg", "jpeg"], maxBytes: 200 * MB, rules: "We post a proof here. Approve it or ask for changes by the due date." },
  pop_report: {
    label: "Proof of performance",
    input: "pop_delivery",
    formats: ["jpg", "jpeg", "png", "mp4", "mov", "pdf", "zip"],
    maxBytes: 4096 * MB,
    rules: "Photos and video from the show, posted by DDN after the event.",
  },
  pop_form: {
    label: "POP request",
    input: "form",
    formats: ["png", "jpg", "jpeg", "webp"],
    maxBytes: 25 * MB,
    rules: "Tell us what you need as proof after the show. If you need something specific captured, like a slide on screen or exact words said on stage, give us the exact slide or wording.",
  },
};

/** Setup (experiences, fixtures, packages) is super admin only for now. */
export function canEditPackage(me: Participant | null, kind?: PackageTemplate["kind"]) {
  void kind;
  return isSuperAdmin(me);
}

/** Super admins (sponsors and speakers) can change event times and locations. */
export function isSuperAdmin(me: Participant | null) {
  return me?.role === "admin" && (me.adminType ?? "all") === "all";
}

/** Asked once per sponsor, across all its areas. */
export const SPONSOR_LEVEL_TYPES: DeliverableType[] = ["brand_kit", "logo_full", "logo_knockout", "brand_guidelines"];

/** Each kit slot is checked with the rules of the matching single-file type. */
export const KIT_SLOTS: Record<KitSlot, { label: string; checkAs: DeliverableType; allowLink: boolean }> = {
  headshot: { label: "Headshot", checkAs: "headshot", allowLink: false },
  logo_full: { label: "Logo, full color", checkAs: "logo_full", allowLink: false },
  logo_knockout: { label: "Logo, white", checkAs: "logo_knockout", allowLink: false },
  guidelines: { label: "Brand guidelines", checkAs: "brand_guidelines", allowLink: true },
};

/** Latest submission per slot, for kit items. A speaker profile also counts its details form. */
export function kitProgress(d: Pick<Deliverable, "slots" | "submissions" | "type">) {
  const slots = d.slots ?? [];
  const latest = Object.fromEntries(slots.map((sl) => [sl, [...d.submissions].reverse().find((s) => s.slot === sl)])) as Record<KitSlot, Deliverable["submissions"][number] | undefined>;
  const hasDetails = d.submissions.some((s) => s.content.kind === "form");
  const needsDetails = d.type === "profile";
  return {
    slots,
    latest,
    hasDetails,
    total: slots.length + (needsDetails ? 1 : 0),
    filled: slots.filter((sl) => latest[sl]).length + (needsDetails && hasDetails ? 1 : 0),
  };
}

/** Latest setup choice on a demo zone item. */
export function demoChoice(d: Pick<Deliverable, "submissions">): "laptop" | "loop" | null {
  const f = [...d.submissions].reverse().find((s) => s.content.kind === "form");
  const v = f?.content.kind === "form" ? f.content.fields.Setup : undefined;
  return v === "Own laptop" ? "laptop" : v === "Loop" ? "loop" : null;
}

/** Has the participant sent everything this item asks for? Decides when it goes to review. */
export function isComplete(d: Pick<Deliverable, "type" | "slots" | "submissions">) {
  const own = d.submissions.filter((s) => !s.isProof);
  if (d.slots?.length || d.type === "profile") {
    const k = kitProgress(d);
    return k.filled === k.total;
  }
  if (d.type === "content_brief" || d.type === "pop_form") return own.some((s) => s.content.kind === "form");
  if (d.type === "demo_content") {
    const c = demoChoice(d);
    return c === "laptop" || (c === "loop" && own.some((s) => s.content.kind !== "form"));
  }
  return own.length > 0;
}

/** The uploads DDN reviews on a task: one per kit slot, the details form, the setup choice, or the latest file. */
export interface ReviewPiece {
  key: string;
  label: string;
  sub?: Submission;
}

export function reviewPieces(d: Deliverable): ReviewPiece[] {
  if (d.type === "proof" || d.type === "pop_report") return [];
  const own = d.submissions.filter((s) => !s.isProof);
  const lastForm = [...own].reverse().find((s) => s.content.kind === "form");
  const lastFile = [...own].reverse().find((s) => s.content.kind !== "form" && !s.slot);
  if (d.slots?.length || d.type === "profile") {
    const k = kitProgress(d);
    return [
      ...(d.type === "profile" ? [{ key: "details", label: "Name and title", sub: lastForm }] : []),
      ...k.slots.map((sl) => ({ key: sl, label: KIT_SLOTS[sl].label, sub: k.latest[sl] })),
    ];
  }
  if (d.type === "content_brief") return [{ key: "messaging", label: "Messaging", sub: lastForm }, ...(lastFile ? [{ key: "file", label: "Graphics", sub: lastFile }] : [])];
  if (d.type === "demo_content") return [{ key: "setup", label: "Screen setup", sub: lastForm }, ...(demoChoice(d) === "loop" ? [{ key: "file", label: "Loop", sub: lastFile }] : [])];
  if (d.type === "pop_form") return [{ key: "form", label: "Request", sub: lastForm }];
  return [{ key: "file", label: TYPE_INFO[d.type].label, sub: lastFile ?? lastForm }];
}

/**
 * A task's status, worked out from its uploads and their reviews:
 * anything sent back means changes requested; every piece approved means approved (with edits if any were);
 * otherwise submitted or in review. Missing pieces keep it with the participant.
 */
export function rollUpReviews(d: Deliverable): Status {
  const pieces = reviewPieces(d);
  if (!pieces.length) return d.status;
  const reviews = pieces.map((p) => p.sub?.review?.status);
  if (reviews.includes("changes_requested")) return "changes_requested";
  if (!isComplete(d)) return d.status === "changes_requested" ? "changes_requested" : "not_started";
  if (reviews.every(Boolean)) return reviews.includes("approved_with_changes") ? "approved_with_changes" : "approved";
  return reviews.some(Boolean) ? "in_review" : "submitted";
}

export const REVIEW_LABEL: Record<UploadReview["status"], string> = { approved: "Approved", approved_with_changes: "Approved with edits", changes_requested: "Changes requested" };

export const STATUS_LABEL: Record<Status, string> = {
  not_started: "Not started",
  submitted: "Submitted",
  in_review: "In review",
  approved: "Approved",
  approved_with_changes: "Approved with changes",
  changes_requested: "Changes requested",
  proof_ready: "Proof ready",
  delivered: "Delivered",
};

/** Statuses a reviewer can set on a file or form deliverable. */
export const REVIEW_STATUSES: Status[] = ["in_review", "approved", "approved_with_changes", "changes_requested"];

export function isDone(d: Deliverable) {
  return d.status === "approved" || d.status === "approved_with_changes" || d.status === "delivered";
}

/** POP delivery opens once the show is over, or when an admin marks it wrapped. */
export function isPopUnlocked(ev: { endDate: string; wrapped?: boolean }) {
  return !!ev.wrapped || today() > ev.endDate;
}

/** Who holds the next move on a deliverable. */
/**
 * A proof with several pieces rolls up to one status: anything waiting on the sponsor comes first,
 * then anything DDN has to redo. Approved once every piece is approved.
 */
export function rollUpParts(parts: string[], ps: Record<string, PartStatus>): Status {
  const v = parts.map((p) => ps[p]);
  if (v.includes("proof_ready")) return "proof_ready";
  if (v.includes("changes_requested")) return "changes_requested";
  if (v.length && v.every((x) => x === "approved")) return "approved";
  return "not_started";
}

export function partProgress(d: Deliverable) {
  const parts = d.parts ?? [];
  return { total: parts.length, approved: parts.filter((p) => d.partStatus?.[p] === "approved").length };
}

export function nextMove(d: Deliverable): "participant" | "ddn" | "done" {
  if (isDone(d)) return "done";
  if (d.type === "pop_report") return "ddn";
  if (d.type === "proof") {
    return d.status === "proof_ready" ? "participant" : "ddn";
  }
  if (d.status === "not_started" || d.status === "changes_requested") return "participant";
  return "ddn";
}

/** Overdue is never set by anyone. It shows when the due date passes and the participant still owes the item. */
export function isOverdue(d: Deliverable, onDate = today()) {
  return onDate > d.dueDate && nextMove(d) === "participant";
}

/** Uploads lock the day after the due date unless an admin reopens. */
export function isLocked(d: Deliverable, onDate = today()) {
  if (d.type === "pop_report") return false;
  return onDate > d.dueDate && !d.reopened && !isDone(d);
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < MB) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 * MB) return `${(n / MB).toFixed(1)} MB`;
  return `${(n / 1024 / MB).toFixed(2)} GB`;
}

export function describeContent(c: Deliverable["submissions"][number]["content"]): string {
  if (c.kind === "file") {
    const dims = c.width && c.height ? `, ${c.width} x ${c.height}px` : "";
    return `${c.name} (${formatBytes(c.size)}${dims})`;
  }
  if (c.kind === "link") return c.url;
  return Object.entries(c.fields)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join(" · ");
}

// ---------- QC at upload ----------

export interface QCResult {
  ok: boolean;
  errors: string[];
  meta: FileMeta;
}

function ext(name: string) {
  const i = name.lastIndexOf(".");
  return i === -1 ? "" : name.slice(i + 1).toLowerCase();
}

async function imageSize(file: File): Promise<{ width: number; height: number } | null> {
  try {
    const bmp = await createImageBitmap(file);
    const size = { width: bmp.width, height: bmp.height };
    bmp.close();
    return size;
  } catch {
    return null;
  }
}

/** Bad formats bounce here, before anyone reviews them. */
export async function checkFile(d: Pick<Deliverable, "type" | "formats">, file: File): Promise<QCResult> {
  const info = TYPE_INFO[d.type];
  const allowed = d.formats?.length ? d.formats : info.formats;
  const e = ext(file.name);
  const errors: string[] = [];
  const meta: FileMeta = { kind: "file", name: file.name, size: file.size, mime: file.type };

  if (!allowed.includes(e)) {
    errors.push(`.${e || "?"} is not accepted here. Accepted: ${allowed.map((a) => "." + a).join(", ")}.`);
  }
  if (info.maxBytes && file.size > info.maxBytes) {
    errors.push(`File is ${formatBytes(file.size)}. The limit is ${formatBytes(info.maxBytes)}. Send a link instead if this is a large file.`);
  }

  const needsPixels = d.type === "headshot" || ((d.type === "logo_full" || d.type === "logo_knockout") && e === "png");
  if (needsPixels && errors.length === 0) {
    const size = await imageSize(file);
    if (!size) {
      errors.push("Could not read the image dimensions. Check the file is a valid image.");
    } else {
      meta.width = size.width;
      meta.height = size.height;
      if (d.type === "headshot" && (size.width < HEADSHOT_MIN || size.height < HEADSHOT_MIN)) {
        errors.push(`Headshot is ${size.width} x ${size.height}px. Minimum is ${HEADSHOT_MIN} x ${HEADSHOT_MIN}px.`);
      }
      if (d.type !== "headshot" && Math.max(size.width, size.height) < LOGO_PNG_MIN_LONG_EDGE) {
        errors.push(`PNG logo is ${size.width} x ${size.height}px. The longest edge must be at least ${LOGO_PNG_MIN_LONG_EDGE}px, or send SVG, AI or EPS.`);
      }
    }
  }
  return { ok: errors.length === 0, errors, meta };
}

export function checkLink(url: string): string | null {
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "https:") return "Links must start with https://";
    return null;
  } catch {
    return "That doesn't look like a link. Paste the full URL, starting with https://";
  }
}
