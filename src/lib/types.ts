// Data model. Kept Supabase-shaped (flat rows, string ids, foreign keys by id)
// so the mock store can be swapped for Postgres tables later.
//
// Event -> Activity -> Experience -> Packages -> Tasks
// The event is the show (SC26). An activity is a DDN-named part of it (DDN Booth, Convergence, After Dark)
// at a venue with an address. An experience happens within an activity (Lightning Talks, the Demo Zone),
// on its own times, and holds sessions or sponsorships. Spaces are what sponsor packages use up there.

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

/** One stretch of time an activity runs. Multi-day experiences have one per day. */
export interface ScheduleBlock {
  date: string;
  start: string;
  end: string;
  label?: string;
}

/** Something physical at an activity that a sponsor brands or plays content on. */
/**
 * Something at an activity that can only be sold so many times at once: a named spot (Left station, Floor 2)
 * or a pool (Partner tables, 12).
 */
export interface Space {
  id: string;
  name: string;
  /** How many can be sold at once. 1 for a named spot. */
  count: number;
}

/** A DDN-named part of the event, like Convergence or After Dark, at one venue. */
export interface Activity {
  id: string;
  eventId: string;
  name: string;
  venueName: string;
  venueAddress: string;
}

export interface Experience {
  id: string;
  eventId: string;
  /** The activity it's part of. */
  activityId: string;
  name: string;
  /** Where inside the venue, like Main Stage or Booth 4211, coffee bar. */
  place: string;
  /** Who it's for. "Other" is on the agenda only (the CAB, the gala). */
  usedBy: "Speakers" | "Sponsors" | "Other";
  schedule: ScheduleBlock[];
  /** Sponsor experiences: what can be sold and how many at once. */
  spaces: Space[];
  /** Speaker experiences: guidelines in a popup, with downloads. */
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
  experienceId: string;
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
  formats?: string[];
  /** Speaker packages: owed by each speaker or once per session. */
  per?: "speaker" | "session";
  /** Skip for DDN speakers (company logos). */
  externalOnly?: boolean;
  slots?: KitSlot[];
  guidelines?: string[];
  templates?: { label: string; href: string }[];
  /** A different template for sponsors on a given space (Floor 2's own artwork template). Keyed by space id. */
  spaceTemplates?: Record<string, { label: string; href: string }[]>;
  /** Only created when the sponsor or session requires POP. */
  pop?: boolean;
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
  experienceId: string;
  name: string;
  /** What's included. */
  particulars: string[];
  /**
   * What it uses at the activity. "pick": one of spaceIds, chosen when the sponsor is added.
   * "all": every space at the activity (a full takeover). "none": no limit.
   */
  takes?: "pick" | "all" | "none";
  spaceIds?: string[];
  /** The sponsor's tasks. Brand files and POP are included on every sponsor package. */
  items: PackageItem[];
}

export interface Sponsorship {
  /** For packages sold by the day: the day bought (YYYY-MM-DD). */
  date?: string;
  /** The DDN liaison for this sponsor. The same on all their packages. */
  liaisonId?: string;
  id: string;
  eventId: string;
  experienceId: string;
  packageId: string;
  sponsor: string;
  /** The space they have, like the Left station or Floor 3. */
  spaceId?: string;
  /** Gets first pick, like choosing their partner table first. */
  priority?: boolean;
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
  experiences: Experience[];
  participants: Participant[];
  sessions: Session[];
  packages: PackageTemplate[];
  sponsorships: Sponsorship[];
  deliverables: Deliverable[];
  log: LogEntry[];
  links: MagicLink[];
}
