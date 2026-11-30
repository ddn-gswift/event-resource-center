import type { Deliverable, DeliverableType, FileMeta, KitSlot, PackageTemplate, Participant, Status } from "./types";

// ---------- Dates (YYYY-MM-DD strings, compared lexically) ----------

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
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
  input: "file" | "file_or_link" | "form" | "proof" | "kit" | "pop_delivery";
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
    rules: "Logos in full color and knockout (white), plus brand guidelines, in one place. Each file is checked as it arrives.",
  },
  profile: { label: "Profile details", input: "form", formats: [], maxBytes: 0, rules: "Preferred name, title and company, as they should appear on screen and print." },
  logo_full: {
    label: "Logo, full color",
    input: "file",
    formats: ["svg", "ai", "eps", "png"],
    maxBytes: 100 * MB,
    rules: `SVG, AI or EPS preferred. PNG accepted at ${LOGO_PNG_MIN_LONG_EDGE}px or more on the longest edge, transparent background.`,
  },
  logo_knockout: {
    label: "Logo, knockout (white)",
    input: "file",
    formats: ["svg", "ai", "eps", "png"],
    maxBytes: 100 * MB,
    rules: `All-white version for dark backgrounds. SVG, AI or EPS preferred. PNG accepted at ${LOGO_PNG_MIN_LONG_EDGE}px or more on the longest edge, transparent background.`,
  },
  headshot: {
    label: "Headshot",
    input: "file",
    formats: ["jpg", "jpeg", "png"],
    maxBytes: 50 * MB,
    rules: `JPG or PNG, at least ${HEADSHOT_MIN} x ${HEADSHOT_MIN}px.`,
  },
  deck: {
    label: "Deck",
    input: "file",
    formats: ["pptx", "ppt"],
    maxBytes: 500 * MB,
    rules: "PPTX or PPT only. No PDF, no HTML. Replaceable up to the due date.",
  },
  brand_guidelines: { label: "Brand guidelines", input: "file_or_link", formats: ["pdf"], maxBytes: 200 * MB, rules: "PDF, or a link." },
  video_loop: {
    label: "Video loop",
    input: "file_or_link",
    formats: ["mp4", "mov"],
    maxBytes: 4096 * MB,
    rules: "MP4 or MOV, 16:9, no audio. Large files by link (Suite, Box, Drive).",
  },
  artwork: { label: "Artwork files", input: "file_or_link", formats: ["pdf", "ai", "eps", "psd", "tif", "tiff"], maxBytes: 2048 * MB, rules: "Print-ready PDF, AI, EPS, PSD or TIFF. Large files by link." },
  proof: { label: "Proof approval", input: "proof", formats: ["pdf", "png", "jpg", "jpeg"], maxBytes: 200 * MB, rules: "DDN posts a proof. Approve it or request changes by the due date." },
  pop_report: {
    label: "Proof of performance",
    input: "pop_delivery",
    formats: ["jpg", "jpeg", "png", "mp4", "mov", "pdf", "zip"],
    maxBytes: 4096 * MB,
    rules: "Photos, video and reports from the show, posted by DDN after the event. Large sets by link (Suite, Box, Drive).",
  },
  pop_form: { label: "POP requirements", input: "form", formats: [], maxBytes: 0, rules: "What proof of performance you need, in your words. Feeds our POP shot list for show week." },
};

/** Sponsor admins edit sponsor packages, speaker admins edit speaker packages. "All" admins edit both. */
export function canEditPackage(me: Participant | null, kind: PackageTemplate["kind"]) {
  if (me?.role !== "admin") return false;
  const t = me.adminType ?? "all";
  return t === "all" || (t === "sponsors" && kind === "sponsor") || (t === "speakers" && kind === "speaker");
}

/** Asked once per sponsor, not once per area. */
export const SPONSOR_LEVEL_TYPES: DeliverableType[] = ["brand_kit", "logo_full", "logo_knockout", "brand_guidelines"];

/** Each brand kit slot is checked with the rules of the matching single-file type. */
export const KIT_SLOTS: Record<KitSlot, { label: string; checkAs: DeliverableType; allowLink: boolean }> = {
  logo_full: { label: "Logo, full color", checkAs: "logo_full", allowLink: false },
  logo_knockout: { label: "Logo, knockout (white)", checkAs: "logo_knockout", allowLink: false },
  guidelines: { label: "Brand guidelines", checkAs: "brand_guidelines", allowLink: true },
};

/** Latest submission per slot, for a brand kit item. */
export function kitProgress(d: Deliverable) {
  const slots = d.slots ?? [];
  const latest = Object.fromEntries(slots.map((sl) => [sl, [...d.submissions].reverse().find((s) => s.slot === sl)])) as Record<KitSlot, Deliverable["submissions"][number] | undefined>;
  return { slots, latest, filled: slots.filter((sl) => latest[sl]).length };
}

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
