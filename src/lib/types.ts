// Data model. Kept Supabase-shaped (flat rows, string ids, foreign keys by id)
// so the mock store can be swapped for Postgres tables later.
//
// Venue -> Activity -> Fixtures -> Packages -> Tasks
// A venue is a place (DDN Booth 4211). An activity happens at a venue (Demo zone,
// Pints and Petabytes) and has its own times. Fixtures are what's physically there
// to brand or play content on. A package is what's sold: a set of fixtures plus
// what's included. Each task in a package has its own due date.

export type Role = "speaker" | "sponsor_contact" | "admin";

/** Which side an admin runs. Only "all" (super admin) can change Setup. */
export type AdminType = "all" | "sponsors" | "speakers";

/** Speaker groups, each with an owner who reviews their presentations. */
export type SpeakerGroup = "partner" | "ddn" | "customer";

export type DeliverableType =
  | "brand_kit"
  | "demo_content"
  | "content_brief"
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

/** Slots inside a kit item: several files arrive together as one task. */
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
  /** IANA time zone, e.g. America/Chicago. Dates are YYYY-MM-DD and times HH:mm, local to this zone, so they map straight to calendar invites. */
  timeZone: string;
  /** Shown under package images. */
  imageDisclaimer?: string;
  /** Set by an admin when the show is over. Lets sponsors and speakers see their POP. */
  wrapped?: boolean;
  note?: string;
}

/** One stretch of time an activity runs. Multi-day activities have one per day. */
export interface ScheduleBlock {
  date: string;
  start: string;
  end: string;
  label?: string;
}

/** Something physical at an activity that a sponsor brands or plays content on. */
export interface Fixture {
  id: string;
  name: string;
  /** "supply": the sponsor sends the file or brings the kit. "build": DDN makes it, the sponsor approves a proof. */
  kind: "supply" | "build";
  /** For supply fixtures: what they send. */
  supplies?: "artwork" | "loop" | "screen";
  /** For build fixtures: ask for messaging and graphics before we build. */
  needsContent?: boolean;
  /** How many sponsors it can be sold to (12 Promenade tables, 1 LED Column). */
  quantity: number;
  /** A part of a larger fixture, like the Left Wrap as half of the Full Back Wall. Selling the whole makes its parts unavailable, and selling a part makes the whole unavailable. */
  partOf?: string;
  /** For build fixtures with several pieces (mirrors, coasters, gobo): one proof each, approved on its own. */
  proofParts?: string[];
  formats?: string[];
  guidelines?: string[];
  /** Template downloads for the sponsor, like the wrap artwork template. */
  templates?: { label: string; href: string }[];
}

export interface Activity {
  id: string;
  eventId: string;
  name: string;
  /** Groups activities on the agenda, like DDN Booth 4211 or Convergence. */
  venue: string;
  /** Where inside the venue. */
  place: string;
  /** Who it's for. "Other" is on the agenda only (the CAB, the gala). */
  usedBy: "Speakers" | "Sponsors" | "Other";
  schedule: ScheduleBlock[];
  fixtures: Fixture[];
  /** Speaker activities: guidelines in a popup, with downloads. */
  guidelines: string[];
  resources?: { label: string; href: string; kind: "pdf" | "pptx" | "png" }[];
}

export interface Participant {
  id: string;
  name: string;
  title: string;
  company: string;
  email: string;
  phone?: string;
  role: Role;
  /** Speakers: their DDN liaison. Sponsors keep theirs on the sponsorship. */
  liaisonId?: string;
  group?: SpeakerGroup;
  /** Admins only: which speaker group they own, or brand. */
  owns?: SpeakerGroup | "brand";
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
  /** This speaker slot needs proof of performance sent after the show. */
  requiresPop?: boolean;
}

/** One task in a package. Generated from fixtures for sponsors; fixed for speakers. */
export interface PackageItem {
  parts?: string[];
  /** Stable key, so date changes in the package reach tasks already created from it. */
  key: string;
  type: DeliverableType;
  label: string;
  dueDate: string;
  fixtureId?: string;
  formats?: string[];
  /** Speaker packages: owed by each speaker or once per session. */
  per?: "speaker" | "session";
  /** Skip for DDN speakers (company logos). */
  externalOnly?: boolean;
  slots?: KitSlot[];
  guidelines?: string[];
  templates?: { label: string; href: string }[];
  /** Only created when the sponsor or session requires POP. */
  pop?: boolean;
}

/** A choice made when the sponsor is added, like which side of the demo zone. */
export interface PackageOption {
  name: string;
  fixtureIds: string[];
}

/** A mockup or photo of what the sponsor gets. Seeded ones have an href; uploaded ones live in IndexedDB under their id. */
export interface SampleImage {
  id: string;
  caption?: string;
  href?: string;
}

export interface PackageTemplate {
  /** Sold one day at a time (demo zone, Compute Cafe). Otherwise sold once for the whole event. */
  perDay?: boolean;
  id: string;
  samples?: SampleImage[];
  kind: "sponsor" | "speaker";
  activityId: string;
  name: string;
  /** What's included. */
  particulars: string[];
  /** Fixtures every sponsor on this package gets. */
  fixtureIds: string[];
  /** Pick one of these when adding the sponsor (Left or Right). */
  options?: PackageOption[];
  optionLabel?: string;
  items: PackageItem[];
}

export interface Sponsorship {
  /** For packages sold by the day: the day bought (YYYY-MM-DD). */
  date?: string;
  /** The DDN liaison for this sponsor. The same on all their packages. */
  liaisonId?: string;
  id: string;
  eventId: string;
  activityId: string;
  packageId: string;
  sponsor: string;
  /** The option picked, like "Left". */
  option?: string;
  particulars: string[];
  contactIds: string[];
  onSiteContact?: string;
  /** The sponsor wants proof of performance. Set per sponsor, stored on each of its packages. */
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
  at: string;
  by: string;
  content: SubmissionContent;
  /** Posted by DDN (a proof). */
  isProof?: boolean;
  note?: string;
  slot?: KitSlot;
  /** Which piece of a multi-part proof this belongs to. */
  part?: string;
  /** DDN's review of this upload. The task's status follows from the reviews. */
  review?: UploadReview;
}

export interface UploadReview {
  status: "approved" | "approved_with_changes" | "changes_requested";
  note?: string;
  by: string;
  at: string;
}

export type PartStatus = "proof_ready" | "approved" | "changes_requested";

export interface Comment {
  id: string;
  at: string;
  by: string;
  text: string;
}

export interface Deliverable {
  parts?: string[];
  partStatus?: Record<string, PartStatus>;
  id: string;
  eventId: string;
  ownerType: "session" | "sponsorship";
  ownerId: string;
  participantId?: string;
  type: DeliverableType;
  label: string;
  dueDate: string;
  /** The package task it came from. */
  itemKey?: string;
  fixtureId?: string;
  /** Set when an admin moves this one task's date. Package date changes then leave it alone. */
  dueOverridden?: boolean;
  status: Status;
  reviewerId?: string;
  formats?: string[];
  note?: string;
  reopened?: boolean;
  /** Brand files: asked once per sponsor, used for every package. */
  sponsorLevel?: boolean;
  slots?: KitSlot[];
  guidelines?: string[];
  templates?: { label: string; href: string }[];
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
