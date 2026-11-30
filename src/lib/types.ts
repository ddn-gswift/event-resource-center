// Data model, mirroring the brief: Event, Activity, Participant, Session,
// Sponsorship, Deliverable, Activity log. Kept Supabase-shaped (flat rows,
// string ids, foreign keys by id) so the mock store can be swapped for
// Postgres tables later without reshaping the UI.

export type Role = "speaker" | "sponsor_contact" | "admin";

/** Speaker groups, each with an owner who reviews their decks. */
export type SpeakerGroup = "partner" | "ddn" | "customer";

export type DeliverableType =
  | "profile"
  | "logo_full"
  | "logo_knockout"
  | "headshot"
  | "deck"
  | "brand_guidelines"
  | "video_loop"
  | "artwork"
  | "proof"
  | "pop_form";

export type Status =
  | "not_started"
  | "submitted"
  | "in_review"
  | "approved"
  | "approved_with_changes"
  | "changes_requested"
  | "proof_ready";

export interface EventRecord {
  id: string;
  name: string;
  venue: string;
  /** First and last show day, YYYY-MM-DD. */
  startDate: string;
  endDate: string;
  timezoneLabel: string;
  /** Default due date offsets, in days before startDate. */
  defaultDeadlines: Record<"print" | "proof" | "speaker_profile" | "pop" | "digital" | "deck", number>;
  note?: string;
}

export interface Activity {
  id: string;
  eventId: string;
  name: string;
  where: "Booth" | "Off floor";
  place: string;
  usedBy: string;
  guidelines: string[];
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
}

export interface PackageTemplate {
  id: string;
  activityId: string;
  name: string;
  particulars: string[];
  deliverables: { type: DeliverableType; label: string; deadline: keyof EventRecord["defaultDeadlines"]; formats?: string[]; note?: string }[];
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
  status: Status;
  reviewerId?: string;
  formats?: string[];
  note?: string;
  reopened?: boolean;
  /** Sponsor-wide brand files (logos, guidelines): asked once per sponsor, used for every area. */
  sponsorLevel?: boolean;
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
