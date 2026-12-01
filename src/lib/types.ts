// Data model, mirroring the brief: Event, Activity, Participant, Session,
// Sponsorship, Deliverable, Activity log. Kept Supabase-shaped (flat rows,
// string ids, foreign keys by id) so the mock store can be swapped for
// Postgres tables later without reshaping the UI.

export type Role = "speaker" | "sponsor_contact" | "admin";

/** Which side an admin runs. Decides which packages they can edit. */
export type AdminType = "all" | "sponsors" | "speakers";

/** Speaker groups, each with an owner who reviews their presentations. */
export type SpeakerGroup = "partner" | "ddn" | "customer";

export type DeliverableType =
  | "brand_kit"
  | "demo_content"
  | "profile"
  | "logo_full"
  | "logo_knockout"
  | "headshot"
  | "deck"
  | "brand_guidelines"
  | "video_loop"
  | "artwork"
  | "proof"
  | "pop_form"
  | "pop_report";

/** Slots inside a brand kit item: logos and guidelines arrive together as one task. */
export type KitSlot = "headshot" | "logo_full" | "logo_knockout" | "guidelines";

export type Status =
  | "not_started"
  | "submitted"
  | "in_review"
  | "approved"
  | "approved_with_changes"
  | "changes_requested"
  | "proof_ready"
  | "delivered";

export interface EventRecord {
  id: string;
  name: string;
  venue: string;
  /** First and last show day, YYYY-MM-DD. */
  startDate: string;
  endDate: string;
  timezoneLabel: string;
  /** Default due date offsets, in days before startDate. Except pop_delivery: days after endDate. */
  defaultDeadlines: Record<"print" | "proof" | "speaker_profile" | "pop" | "digital" | "deck" | "pop_delivery", number>;
  /** Set by an admin when the show is over. Opens POP delivery before the end date passes. */
  wrapped?: boolean;
  note?: string;
}

/** A time block on the agenda: show hours, a reception, a workshop. */
export interface ScheduleBlock {
  id?: string;
  date: string;
  start: string;
  end: string;
  label: string;
  /** Overrides the activity's location for this block. */
  place?: string;
  /** Don't list the activity's sponsors on this block (the CAB isn't sponsored). */
  noSponsors?: boolean;
}

export interface Activity {
  id: string;
  eventId: string;
  name: string;
  where: "Booth" | "Off floor";
  /** Groups locations on the agenda, like DDN Booth 4211 or Convergence. */
  venue?: string;
  place: string;
  usedBy: string;
  /** Speaker guidelines, shown in a popup with the downloads below. Sponsor guidance lives on each task. */
  guidelines: string[];
  resources?: { label: string; href: string; kind: "pdf" | "pptx" | "png" }[];
  /** Time blocks for the agenda (show hours, receptions). Sessions add their own times. */
  schedule?: ScheduleBlock[];
}

export interface Participant {
  id: string;
  name: string;
  title: string;
  company: string;
  email: string;
  role: Role;
  group?: SpeakerGroup;
  /** Admins only: which speaker group they own, or schedule owner. */
  owns?: SpeakerGroup | "schedule" | "brand";
  adminType?: AdminType;
}

export interface Session {
  id: string;
  eventId: string;
  activityId: string;
  title: string;
  date: string; // YYYY-MM-DD
  start: string; // HH:MM, event local time
  end: string;
  place: string;
  speakerIds: string[];
  /** This speaker slot needs proof of performance (photos, recording) sent after the show. */
  requiresPop?: boolean;
}

export type DeadlineKey = keyof EventRecord["defaultDeadlines"];

export interface PackageItem {
  type: DeliverableType;
  label: string;
  deadline: DeadlineKey;
  formats?: string[];
  note?: string;
  /** Speaker packages: owed by each speaker (profile, headshot) or once per session (deck). */
  per?: "speaker" | "session";
  /** Speaker packages: skip for DDN speakers (company logos). */
  externalOnly?: boolean;
  /** Brand kit items: which files it asks for. */
  slots?: KitSlot[];
  /** Guidance for this task only, shown on the task. */
  guidelines?: string[];
}

/** What a sponsor gets and owes, or what a speaker owes, for one activity. */
export interface PackageTemplate {
  id: string;
  kind: "sponsor" | "speaker";
  activityId: string;
  name: string;
  particulars: string[];
  deliverables: PackageItem[];
}

export interface Sponsorship {
  id: string;
  eventId: string;
  activityId: string;
  packageId: string;
  sponsor: string;
  particulars: string[];
  contactIds: string[];
  onSiteContact?: string;
  /** The sponsor wants proof of performance. Set per sponsor, stored on each of its sponsorships. */
  requiresPop?: boolean;
}

export interface FileMeta {
  kind: "file";
  name: string;
  size: number;
  mime: string;
  width?: number;
  height?: number;
}
export interface LinkMeta {
  kind: "link";
  url: string;
}
export interface FormMeta {
  kind: "form";
  fields: Record<string, string>;
}
export type SubmissionContent = FileMeta | LinkMeta | FormMeta;

export interface Submission {
  id: string;
  at: string; // ISO
  by: string; // participant id
  content: SubmissionContent;
  /** For proofs: posted by an admin. */
  isProof?: boolean;
  note?: string;
  /** Brand kit items: which slot this file fills. */
  slot?: KitSlot;
}

export interface Comment {
  id: string;
  at: string;
  by: string;
  text: string;
}

export interface Deliverable {
  id: string;
  eventId: string;
  ownerType: "session" | "sponsorship";
  ownerId: string;
  /** Per-person items (profile, headshot, speaker logo). Empty for shared items like a session deck. */
  participantId?: string;
  type: DeliverableType;
  label: string;
  dueDate: string; // YYYY-MM-DD
  /** Which default deadline this came from, so changing the default can move it. */
  deadline?: DeadlineKey;
  /** Set when an admin picks a due date by hand. Default changes then leave it alone. */
  dueOverridden?: boolean;
  status: Status;
  reviewerId?: string;
  formats?: string[];
  note?: string;
  reopened?: boolean;
  /** Sponsor-wide brand files (logos, guidelines): asked once per sponsor, used for every area. */
  sponsorLevel?: boolean;
  /** Brand kit items: the files it asks for. */
  slots?: KitSlot[];
  guidelines?: string[];
  submissions: Submission[];
  comments: Comment[];
}

export interface LogEntry {
  id: string;
  at: string;
  by: string;
  action: string;
  deliverableId?: string;
  detail?: string;
}

export interface MagicLink {
  token: string;
  participantId: string;
  createdAt: string;
}

export interface AppState {
  version: number;
  events: EventRecord[];
  activities: Activity[];
  participants: Participant[];
  sessions: Session[];
  packages: PackageTemplate[];
  sponsorships: Sponsorship[];
  deliverables: Deliverable[];
  log: LogEntry[];
  links: MagicLink[];
}
