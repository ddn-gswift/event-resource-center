import { addDays, today } from "./rules";
import { sessionItems, sponsorshipItems } from "./generate";
import type {
  Activity,
  AppState,
  DeadlineKey,
  Deliverable,
  DeliverableType,
  EventRecord,
  KitSlot,
  LogEntry,
  PackageItem,
  PackageTemplate,
  Participant,
  Session,
  Sponsorship,
  SubmissionContent,
} from "./types";

export const STATE_VERSION = 12;

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

/**
 * Sample data built from SC26 Chicago. Activities and venues are real; people and sponsor names
 * are placeholders. Dates move on every reset so the show is three to four weeks out and some
 * items are overdue.
 */
export function buildSeed(): AppState {
  // Convergence day is a Monday, as at SC26: the first Monday at least 3 weeks out.
  const base = addDays(today(), 21);
  const [by, bm, bd] = base.split("-").map(Number);
  const dow = new Date(by, bm - 1, bd).getDay();
  const S = addDays(base, (8 - dow) % 7);
  const ev: EventRecord = {
    id: "ev_sc26",
    name: "SC26 Chicago (sample)",
    venue: "McCormick Place, Booth 4211",
    startDate: S,
    endDate: addDays(S, 3),
    timezoneLabel: "Central",
    defaultDeadlines: { print: 28, proof: 21, speaker_profile: 14, pop: 14, digital: 10, deck: 7, pop_delivery: 14 },
    note: "SC26 activities and venues. People and sponsor names are placeholders. Dates move so the show is always about 3 weeks out.",
  };

  const showHours = [0, 1, 2]
    .map((i) => ({ date: addDays(S, i + 1), start: "10:00", end: "18:00", label: "Exhibit hall open" }))
    .concat([{ date: S, start: "19:00", end: "21:00", label: "Opening gala on the exhibit floor" }]);
  const res = (label: string, file: string, kind: "pdf" | "pptx" | "png") => ({ label, href: `${basePath}/resources/${file}`, kind });

  const activities: Activity[] = [
    {
      id: "a_theater",
      eventId: ev.id,
      venue: "DDN Booth 4211",
      name: "Booth theater",
      where: "Booth",
      place: "Booth 4211, theater LED wall",
      usedBy: "Speakers",
      guidelines: [
        "The LED wall is 16:9. Build your slides at 1920 x 1080.",
        "Start from the DDN theater template. Keep the bottom 10% of each slide clear for the name overlay.",
        "PowerPoint only. PDFs and HTML files can't be played on the wall.",
        "You have 20 minutes: 15 to talk, 5 for questions.",
        "Check in at the theater stage 30 minutes before your slot.",
        "We supply a lav mic, a clicker and a confidence monitor.",
      ],
      resources: [
        res("Speaker guidelines (PDF)", "booth-theater-speaker-guidelines.pdf", "pdf"),
        res("Presentation template (PPTX)", "ddn-booth-theater-template.pptx", "pptx"),
        res("Name overlay template (PNG, 1920 x 1080)", "booth-theater-overlay-1920x1080.png", "png"),
      ],
    },
    {
      id: "a_lightning",
      eventId: ev.id,
      venue: "Convergence",
      name: "Lightning Talks",
      where: "Off floor",
      place: "Convergence, Revel Motor Row main stage",
      usedBy: "Speakers",
      guidelines: [
        "Lightning talks are 10 minutes, with no Q&A.",
        "Build at 1920 x 1080 from the Convergence template.",
        "PowerPoint only.",
        "Check in at the main stage 15 minutes before your slot.",
      ],
      resources: [
        res("Speaker guidelines (PDF)", "lightning-talks-speaker-guidelines.pdf", "pdf"),
        res("Presentation template (PPTX)", "ddn-convergence-template.pptx", "pptx"),
      ],
    },
    { id: "a_demo", eventId: ev.id, venue: "DDN Booth 4211", name: "Demo zone", where: "Booth", place: "Booth 4211, demo zone", usedBy: "Sponsors", schedule: showHours, guidelines: [] },
    { id: "a_hosp", eventId: ev.id, venue: "DDN Booth 4211", name: "Hospitality", where: "Booth", place: "Booth 4211, Perks counter", usedBy: "Sponsors", schedule: showHours, guidelines: [] },
    { id: "a_column", eventId: ev.id, venue: "DDN Booth 4211", name: "Column takeover", where: "Booth", place: "Booth 4211, column tower", usedBy: "Sponsors", schedule: showHours, guidelines: [] },
    {
      id: "a_conv",
      eventId: ev.id,
      venue: "Convergence",
      name: "Convergence",
      where: "Off floor",
      place: "Revel Motor Row, 2400 S Michigan Ave",
      usedBy: "Sponsors",
      schedule: [
        { date: S, start: "09:00", end: "16:30", label: "Customer Workshop and CAB", noSponsors: true },
        { date: S, start: "13:00", end: "16:30", label: "Partner Promenade" },
      ],
      guidelines: [],
    },
    {
      id: "a_after",
      eventId: ev.id,
      venue: "After Dark",
      name: "After Dark",
      where: "Off floor",
      place: "Celeste, 111 W Hubbard St",
      usedBy: "Sponsors",
      schedule: [{ date: addDays(S, 1), start: "19:00", end: "01:00", label: "DDN After Dark" }],
      guidelines: [],
    },
  ];

  const P = (p: Participant) => p;
  const participants: Participant[] = [
    // Admins
    P({ id: "p_admin_brand", name: "Alex Morgan", title: "Head of Brand", company: "DDN", email: "alex.morgan@example.com", role: "admin", owns: "brand", adminType: "all" }),
    P({ id: "p_admin_partner", name: "Jordan Reyes", title: "Partner speakers", company: "DDN", email: "jordan.reyes@example.com", role: "admin", owns: "partner", adminType: "speakers" }),
    P({ id: "p_admin_ddn", name: "Casey Lin", title: "DDN speakers", company: "DDN", email: "casey.lin@example.com", role: "admin", owns: "ddn", adminType: "speakers" }),
    P({ id: "p_admin_customer", name: "Riley Brooks", title: "Customer speakers", company: "DDN", email: "riley.brooks@example.com", role: "admin", owns: "customer", adminType: "speakers" }),
    P({ id: "p_admin_events", name: "Taylor Quinn", title: "Events, sponsors", company: "DDN", email: "taylor.quinn@example.com", role: "admin", adminType: "sponsors" }),
    // Speakers (placeholder names)
    P({ id: "sp_whitfield", name: "Dana Whitfield", title: "Product Lead, AI Infrastructure", company: "Stratus Cloud", email: "dana.whitfield@example.com", role: "speaker", group: "partner" }),
    P({ id: "sp_osei", name: "Marcus Osei", title: "Solutions Architect", company: "Vector Compute", email: "marcus.osei@example.com", role: "speaker", group: "partner" }),
    P({ id: "sp_park", name: "Lena Park", title: "CTO", company: "Lumen Labs", email: "lena.park@example.com", role: "speaker", group: "partner" }),
    P({ id: "sp_ruiz", name: "Ana Ruiz", title: "Head of Platform", company: "Helix Data", email: "ana.ruiz@example.com", role: "speaker", group: "customer" }),
    P({ id: "sp_becker", name: "Tom Becker", title: "HPC Lead", company: "Northfield University", email: "tom.becker@example.com", role: "speaker", group: "customer" }),
    P({ id: "sp_natarajan", name: "Priya Natarajan", title: "Principal Engineer, Infinia", company: "DDN", email: "priya.natarajan@example.com", role: "speaker", group: "ddn" }),
    P({ id: "sp_holt", name: "James Holt", title: "VP Product, EXAScaler", company: "DDN", email: "james.holt@example.com", role: "speaker", group: "ddn" }),
    // Sponsor contacts (placeholder names)
    P({ id: "sc_ng", name: "Rachel Ng", title: "Partner Marketing", company: "Stratus Cloud", email: "rachel.ng@example.com", role: "sponsor_contact" }),
    P({ id: "sc_carter", name: "Ben Carter", title: "Event Marketing", company: "Stratus Cloud", email: "ben.carter@example.com", role: "sponsor_contact" }),
    P({ id: "sc_chen", name: "Ivy Chen", title: "Partner Marketing", company: "Vector Compute", email: "ivy.chen@example.com", role: "sponsor_contact" }),
    P({ id: "sc_brandt", name: "Julia Brandt", title: "Marketing Manager", company: "Contoso Systems", email: "julia.brandt@example.com", role: "sponsor_contact" }),
    P({ id: "sc_ortiz", name: "Sam Ortiz", title: "Field Marketing", company: "Vantage Networks", email: "sam.ortiz@example.com", role: "sponsor_contact" }),
    P({ id: "sc_haddad", name: "Omar Haddad", title: "Event Lead", company: "Northwind Compute", email: "omar.haddad@example.com", role: "sponsor_contact" }),
  ];

  const sessions: Session[] = [
    { id: "s_conv1", eventId: ev.id, activityId: "a_lightning", title: "Infinia in production", date: S, start: "13:30", end: "13:40", place: "Revel Motor Row, main stage", speakerIds: ["sp_natarajan"] },
    { id: "s_conv2", eventId: ev.id, activityId: "a_lightning", title: "Scaling inference data at Helix Data", date: S, start: "13:45", end: "13:55", place: "Revel Motor Row, main stage", speakerIds: ["sp_ruiz"] },
    { id: "s_th1", eventId: ev.id, activityId: "a_theater", title: "Stratus Cloud and DDN: managed parallel file systems for AI", date: addDays(S, 1), start: "10:30", end: "10:50", place: "Booth 4211 theater", speakerIds: ["sp_whitfield"], requiresPop: true },
    { id: "s_th2", eventId: ev.id, activityId: "a_theater", title: "EXA7: what's new", date: addDays(S, 1), start: "13:00", end: "13:20", place: "Booth 4211 theater", speakerIds: ["sp_holt"] },
    { id: "s_th3", eventId: ev.id, activityId: "a_theater", title: "Feeding the GPUs: training at scale", date: addDays(S, 1), start: "14:30", end: "14:50", place: "Booth 4211 theater", speakerIds: ["sp_osei"] },
    { id: "s_th4", eventId: ev.id, activityId: "a_theater", title: "Research data pipelines at Northfield", date: addDays(S, 2), start: "11:00", end: "11:20", place: "Booth 4211 theater", speakerIds: ["sp_becker"] },
    { id: "s_th5", eventId: ev.id, activityId: "a_theater", title: "Lumen Labs on DDN", date: addDays(S, 2), start: "17:00", end: "17:20", place: "Booth 4211 theater", speakerIds: ["sp_park"] },
  ];

  const D = (type: DeliverableType, label: string, deadline: DeadlineKey, extra: Partial<PackageItem> = {}): PackageItem => ({ type, label, deadline, ...extra });

  // Logos and guidelines arrive together as one task, once per sponsor.
  const brandFiles = D("brand_kit", "Brand files", "print", {
    slots: ["logo_full", "logo_knockout", "guidelines"],
    guidelines: ["We use these for every area you've sponsored, so you only send them once.", "The white logo goes on dark backgrounds, so it needs to be all white. A color logo on a transparent background won't work."],
  });
  const speakerProfile = D("profile", "Speaker profile", "speaker_profile", {
    per: "speaker",
    slots: ["headshot", "logo_full", "logo_knockout"],
    guidelines: ["We use these for your speaker card, the agenda screens and the name overlay on stage.", "Use the name and title you want on screen."],
  });
  const presentation = (minutes: string) =>
    D("deck", "Presentation", "deck", {
      per: "session",
      guidelines: [`Plan for ${minutes}.`, "Build at 1920 x 1080 from the template in the speaker guidelines.", "PowerPoint only. You can upload a new version up to the due date."],
    });

  const packages: PackageTemplate[] = [
    // Speaker packages. Particulars are what the speaker gets. Edited by speaker admins.
    {
      id: "pk_sp_theater",
      kind: "speaker",
      activityId: "a_theater",
      name: "Booth theater session",
      particulars: [
        "A 20 minute slot on the booth theater LED wall",
        "Lav mic, clicker and confidence monitor on stage",
        "Your session recorded and posted to DDN's YouTube channel",
        "A speaker card promoted on DDN's social channels before the show",
        "Your name and session on the booth agenda screens",
      ],
      deliverables: [speakerProfile, presentation("15 minutes plus 5 minutes of questions")],
    },
    {
      id: "pk_sp_lightning",
      kind: "speaker",
      activityId: "a_lightning",
      name: "Convergence lightning talk",
      particulars: [
        "A 10 minute lightning talk on the Convergence main stage",
        "A speaker card promoted on DDN's social channels before the show",
        "Your talk in the Convergence recap video",
      ],
      deliverables: [speakerProfile, presentation("10 minutes, no Q&A")],
    },
    // Sponsor packages. Particulars are what the sponsor gets. Edited by sponsor admins.
    {
      id: "pk_demo",
      kind: "sponsor",
      activityId: "a_demo",
      name: "Demo zone station",
      particulars: [
        "Your own demo station in the booth demo zone, every show hour",
        "A demo zone screen at the station (HDMI)",
        "A half-height print panel with your logo, designed and printed by DDN",
      ],
      deliverables: [
        brandFiles,
        D("demo_content", "Demo setup", "digital", {
          formats: ["pptx", "mp4", "mov"],
          guidelines: [
            "Sponsoring the demo zone means staffing it. Someone from your team needs to be at the station every show hour.",
            "Bringing a laptop: it connects to the screen by HDMI. Bring your own adapter if you need one.",
            "Playing a loop: send an MP4 or a PPTX set to auto-advance, 1920 x 1080, no audio.",
            "For a more complex build we can supply a Mac mini. Ask your DDN contact.",
          ],
        }),
        D("proof", "Print panel proof", "proof", { guidelines: ["We design the panel from your brand files.", "Check the logo and spelling, then approve or ask for changes."] }),
      ],
    },
    {
      id: "pk_column",
      kind: "sponsor",
      activityId: "a_column",
      name: "Column takeover",
      particulars: ["Two faces of the booth column tower, every show hour", "Your loop running under the DDN lockup"],
      deliverables: [
        brandFiles,
        D("video_loop", "Column loop", "digital", {
          guidelines: ["1536 x 1152px for each face.", "MP4, 15 to 30 seconds, no audio.", "The top panel holds the DDN lockup, so keep key content out of the top 20%."],
        }),
      ],
    },
    {
      id: "pk_hosp",
      kind: "sponsor",
      activityId: "a_hosp",
      name: "Hospitality sponsor",
      particulars: ["Your logo on the Perks counter signage", "Your loop on the two hospitality screens"],
      deliverables: [
        brandFiles,
        D("video_loop", "Hospitality screen loop", "digital", { guidelines: ["MP4, 1920 x 1080, no audio.", "15 to 60 seconds. It plays on repeat all day."] }),
        D("proof", "Perks signage proof", "proof", { guidelines: ["We design the counter signage from your brand files.", "Check the logo and spelling, then approve or ask for changes."] }),
      ],
    },
    {
      id: "pk_promenade",
      kind: "sponsor",
      activityId: "a_conv",
      name: "Partner Promenade",
      particulars: [
        "A partner table on the Partner Promenade, 1pm to 4:30pm",
        "A pull-up banner in Convergence colors, made by DDN",
        "Your logo on the Convergence partner wall and landing page",
      ],
      deliverables: [
        brandFiles,
        D("proof", "Pull-up banner proof", "proof", {
          guidelines: ["We design the pull-up in Convergence colors from your brand files.", "You're welcome to bring your own pull-up as well."],
        }),
      ],
    },
    {
      id: "pk_afterdark",
      kind: "sponsor",
      activityId: "a_after",
      name: "After Dark floor sponsor",
      particulars: ["One floor at Celeste, signed \"DDN After Dark, supported by <Sponsor>\"", "Your logo on the mirrors, coasters, table cards and gobo, made by DDN"],
      deliverables: [
        brandFiles,
        D("proof", "Floor branding proof", "proof", { guidelines: ["We design the floor branding from your brand files.", "Check the logo and the sponsor line, then approve or ask for changes."] }),
      ],
    },
  ];

  // Sponsorship particulars hold only what's specific to this sponsor. The package's show above them.
  const sponsorships: Sponsorship[] = [
    { id: "sh_stratus_demo", eventId: ev.id, activityId: "a_demo", packageId: "pk_demo", sponsor: "Stratus Cloud", particulars: [], contactIds: ["sc_ng", "sc_carter"], onSiteContact: "Taylor Quinn, DDN events", requiresPop: true },
    { id: "sh_stratus_prom", eventId: ev.id, activityId: "a_conv", packageId: "pk_promenade", sponsor: "Stratus Cloud", particulars: [], contactIds: ["sc_ng"], onSiteContact: "Taylor Quinn, DDN events", requiresPop: true },
    { id: "sh_vector_prom", eventId: ev.id, activityId: "a_conv", packageId: "pk_promenade", sponsor: "Vector Compute", particulars: ["Two Convergence screens for Vector Compute content"], contactIds: ["sc_chen"], onSiteContact: "Taylor Quinn, DDN events", requiresPop: true },
    { id: "sh_contoso_col", eventId: ev.id, activityId: "a_column", packageId: "pk_column", sponsor: "Contoso Systems", particulars: [], contactIds: ["sc_brandt"] },
    { id: "sh_vantage_hosp", eventId: ev.id, activityId: "a_hosp", packageId: "pk_hosp", sponsor: "Vantage Networks", particulars: [], contactIds: ["sc_ortiz"] },
    { id: "sh_northwind_ad", eventId: ev.id, activityId: "a_after", packageId: "pk_afterdark", sponsor: "Northwind Compute", particulars: ["Floor 1, the Whiskey Bar: 50 seated or 125 standing"], contactIds: ["sc_haddad"], requiresPop: true },
    { id: "sh_contoso_ad", eventId: ev.id, activityId: "a_after", packageId: "pk_afterdark", sponsor: "Contoso Systems", particulars: ["Floor 3, the Disco: 75 to 90 standing"], contactIds: ["sc_brandt"] },
  ];

  // ---- Deliverables, generated from the packages ----
  let n = 0;
  const nextId = () => `d${++n}`;
  const ctx = { events: [ev], packages, participants, sessions, sponsorships, deliverables: [] as Deliverable[] };
  for (const s of sessions) ctx.deliverables.push(...sessionItems(ctx, s, nextId));
  for (const sh of sponsorships) ctx.deliverables.push(...sponsorshipItems(ctx, sh, nextId));
  const deliverables = ctx.deliverables;

  // ---- Some history, so every state shows up ----
  const log: LogEntry[] = [];
  const ago = (days: number, hour = 10) => {
    const d = new Date();
    d.setDate(d.getDate() - days);
    d.setHours(hour, 15, 0, 0);
    return d.toISOString();
  };
  let sub = 0;
  const find = (owner: string, type: DeliverableType, participantId?: string) =>
    deliverables.find((d) => d.ownerId === owner && d.type === type && (!participantId || d.participantId === participantId))!;
  const submit = (d: Deliverable, by: string, content: SubmissionContent, at: string, isProof = false, slot?: KitSlot) => {
    d.submissions.push({ id: `sub${++sub}`, at, by, content, isProof, slot });
    log.push({ id: `l${log.length + 1}`, at, by, action: isProof ? "Posted proof" : slot ? `Uploaded ${slot.replace("_", " ")}` : "Submitted", deliverableId: d.id });
  };
  const status = (d: Deliverable, s: Deliverable["status"], by: string, at: string, comment?: string) => {
    d.status = s;
    if (comment) d.comments.push({ id: `c${d.comments.length + 1}${d.id}`, at, by, text: comment });
    log.push({ id: `l${log.length + 1}`, at, by, action: `Set status: ${s.replace(/_/g, " ")}`, deliverableId: d.id, detail: comment });
  };
  const file = (name: string, size: number, mime: string, width?: number, height?: number): SubmissionContent => ({ kind: "file", name, size, mime, width, height });
  const pptx = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

  // Stratus Cloud: brand files in, but the white logo was the color one. Sent back.
  let d = find("sh_stratus_demo", "brand_kit");
  submit(d, "sc_ng", file("StratusCloud_logo_fullcolor.svg", 18_400, "image/svg+xml"), ago(9), false, "logo_full");
  submit(d, "sc_ng", file("StratusCloud_logo_white.png", 410_000, "image/png", 2400, 400), ago(9), false, "logo_knockout");
  submit(d, "sc_carter", { kind: "link", url: "https://drive.example.com/stratus-cloud-brand-guidelines" }, ago(7), false, "guidelines");
  status(d, "changes_requested", "p_admin_brand", ago(6), "The full color logo and guidelines are good. The white logo is the color mark on a transparent background. We need an all-white version for the dark print panel.");
  d.reopened = true;
  d = find("sh_stratus_demo", "proof");
  submit(d, "p_admin_brand", file("SC26_DemoZone_StratusCloud_panel_v1.pdf", 3_200_000, "application/pdf"), ago(1, 15), true);
  d.status = "proof_ready";
  d = find("sh_stratus_demo", "demo_content");
  submit(d, "sc_carter", { kind: "form", fields: { Setup: "Own laptop", Equipment: "MacBook Pro, USB-C to HDMI", Staff: "Ben Carter, plus one SE each day" } }, ago(3));
  status(d, "approved", "p_admin_events", ago(2));

  // Vector Compute: brand files approved, proof still with DDN
  d = find("sh_vector_prom", "brand_kit");
  submit(d, "sc_chen", file("VectorCompute_logo_horizontal.ai", 1_100_000, "application/postscript"), ago(12), false, "logo_full");
  submit(d, "sc_chen", file("VectorCompute_logo_horizontal_white.ai", 1_000_000, "application/postscript"), ago(12), false, "logo_knockout");
  submit(d, "sc_chen", { kind: "link", url: "https://box.example.com/vector-compute-brand" }, ago(12), false, "guidelines");
  status(d, "approved", "p_admin_brand", ago(11), "Current marks. Good.");
  d = find("sh_vector_prom", "pop_form");
  submit(d, "sc_chen", { kind: "form", fields: { Request: "A wide shot of our Promenade table with people at it. We also need the Convergence screen showing our 'Accelerated by Vector Compute' slide, and the host saying \"Partner Promenade, accelerated by Vector Compute\" in the welcome. Those exact words are in our contract." } }, ago(4));
  status(d, "approved", "p_admin_events", ago(3));

  // Contoso: brand files in, waiting on review
  d = find("sh_contoso_col", "brand_kit");
  submit(d, "sc_brandt", file("contoso_logo.eps", 640_000, "application/postscript"), ago(5), false, "logo_full");
  submit(d, "sc_brandt", file("contoso_logo_white.eps", 610_000, "application/postscript"), ago(5), false, "logo_knockout");
  submit(d, "sc_brandt", file("Contoso_Brand_Guidelines_2026.pdf", 8_400_000, "application/pdf"), ago(5), false, "guidelines");
  d.status = "submitted";

  // Speakers
  d = find("s_th1", "deck");
  submit(d, "sp_whitfield", file("StratusCloud_DDN_SC26_theater.pptx", 48_000_000, pptx), ago(2));
  d.status = "submitted";
  d = find("s_th1", "profile", "sp_whitfield");
  submit(d, "sp_whitfield", { kind: "form", fields: { "Preferred name": "Dana Whitfield", Title: "Product Lead, AI Infrastructure", Company: "Stratus Cloud" } }, ago(4));
  submit(d, "sp_whitfield", file("dana_whitfield.jpg", 6_100_000, "image/jpeg", 3000, 3000), ago(4), false, "headshot");
  submit(d, "sp_whitfield", file("StratusCloud_logo_fullcolor.svg", 18_400, "image/svg+xml"), ago(4), false, "logo_full");
  submit(d, "sp_whitfield", file("StratusCloud_logo_allwhite.svg", 17_900, "image/svg+xml"), ago(4), false, "logo_knockout");
  status(d, "approved", "p_admin_brand", ago(3));

  d = find("s_th2", "deck");
  submit(d, "sp_holt", file("EXA7_whats_new_v3.pptx", 72_000_000, pptx), ago(3));
  status(d, "in_review", "p_admin_ddn", ago(2));

  d = find("s_conv1", "deck");
  submit(d, "sp_natarajan", file("Infinia_in_production.pptx", 31_000_000, pptx), ago(6));
  status(d, "approved_with_changes", "p_admin_ddn", ago(5), "Approved. We'll update slide 2 to the current customer logos on our side.");

  d = find("s_th3", "deck");
  submit(d, "sp_osei", file("Feeding_the_GPUs.pptx", 55_000_000, pptx), ago(4));
  status(d, "changes_requested", "p_admin_partner", ago(3), "Slides 6 to 9 are pictures of a PDF. Please rebuild them as normal slides at 16:9 so the overlay lines up.");

  // Lumen Labs came back late, so nothing is in yet.

  log.sort((a, b) => a.at.localeCompare(b.at));

  return {
    version: STATE_VERSION,
    events: [ev],
    activities,
    participants,
    sessions,
    packages,
    sponsorships,
    deliverables,
    log,
    links: [],
  };
}
