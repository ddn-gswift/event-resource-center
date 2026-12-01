import { addDays, reviewPieces, rollUpReviews, today } from "./rules";
import { sessionItems, sponsorPackageItems, sponsorshipItems } from "./generate";
import type { Activity, AppState, Deliverable, DeliverableType, EventRecord, KitSlot, LogEntry, PackageItem, PackageTemplate, Participant, Session, Sponsorship, SubmissionContent } from "./types";

export const STATE_VERSION = 19;

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

/**
 * Sample data shaped like SC26 Chicago and GTC: real activity types and venues,
 * placeholder people and sponsor names. Dates move on every reset so the show is
 * three to four weeks out and some tasks are overdue.
 */
export function buildSeed(): AppState {
  // Convergence day is a Monday: the first Monday at least 3 weeks out.
  const base = addDays(today(), 21);
  const [by, bm, bd] = base.split("-").map(Number);
  const dow = new Date(by, bm - 1, bd).getDay();
  const S = addDays(base, (8 - dow) % 7);
  const ev: EventRecord = {
    id: "ev_sc26",
    name: "SC26 Chicago (sample)",
    venue: "McCormick Place",
    startDate: S,
    endDate: addDays(S, 3),
    timeZone: "America/Chicago",
    imageDisclaimer: "Images are for illustration only. Final design, sizing and placement may vary.",
    note: "Activities and venues from SC26. People and sponsor names are placeholders. Dates move so the show is always about 3 weeks out.",
  };

  const res = (label: string, file: string, kind: "pdf" | "pptx" | "png") => ({ label, href: `${basePath}/resources/${file}`, kind });
  const tpl = (label: string, file: string) => ({ label, href: `${basePath}/resources/${file}` });
  const showDays = [1, 2, 3].map((i) => addDays(S, i));
  const hall = (start = "10:00", end = "18:00") => showDays.map((date) => ({ date, start, end }));
  const A = (a: Omit<Activity, "eventId">): Activity => ({ ...a, eventId: ev.id });

  const activities: Activity[] = [
    // DDN Booth 4211
    A({
      id: "a_theater",
      name: "DDN Booth Theater",
      venue: "DDN Booth 4211",
      place: "Theater LED Wall",
      usedBy: "Speakers",
      schedule: hall(),
      fixtures: [],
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
    }),
    A({
      id: "a_demo",
      name: "DDN Demo Zone",
      venue: "DDN Booth 4211",
      place: "Demo Zone, two stations",
      usedBy: "Sponsors",
      schedule: hall(),
      guidelines: [],
      fixtures: [
        {
          id: "f_tv_left",
          name: "Left TV",
          kind: "supply",
          supplies: "screen",
          quantity: 1,
          guidelines: [
            "Sponsoring the demo zone means staffing it. Someone from your team needs to be at the station every show hour.",
            "Your own laptop connects by HDMI. Bring an adapter if you need one.",
            "A loop should be an MP4 or a PPTX set to auto-advance, 1920 x 1080, no audio.",
            "For a more complex build we can supply a Mac mini.",
          ],
        },
        {
          id: "f_tv_right",
          name: "Right TV",
          kind: "supply",
          supplies: "screen",
          quantity: 1,
          guidelines: [
            "Sponsoring the demo zone means staffing it. Someone from your team needs to be at the station every show hour.",
            "Your own laptop connects by HDMI. Bring an adapter if you need one.",
            "A loop should be an MP4 or a PPTX set to auto-advance, 1920 x 1080, no audio.",
            "For a more complex build we can supply a Mac mini.",
          ],
        },
        {
          id: "f_wrap_left",
          name: "Left Wrap",
          partOf: "f_wrap_full",
          kind: "supply",
          supplies: "artwork",
          quantity: 1,
          formats: ["pdf", "ai", "eps"],
          guidelines: ["Use our template. It has the bleed and the DDN lockup area marked.", "Print-ready PDF, AI or EPS, with fonts outlined."],
          templates: [tpl("Left Wrap template, 10 x 8 ft (PDF)", "demo-zone-wrap-half-template.pdf")],
        },
        {
          id: "f_wrap_right",
          name: "Right Wrap",
          partOf: "f_wrap_full",
          kind: "supply",
          supplies: "artwork",
          quantity: 1,
          formats: ["pdf", "ai", "eps"],
          guidelines: ["Use our template. It has the bleed and the DDN lockup area marked.", "Print-ready PDF, AI or EPS, with fonts outlined."],
          templates: [tpl("Right Wrap template, 10 x 8 ft (PDF)", "demo-zone-wrap-half-template.pdf")],
        },
        {
          id: "f_wrap_full",
          name: "Full Back Wall",
          kind: "supply",
          supplies: "artwork",
          quantity: 1,
          formats: ["pdf", "ai", "eps"],
          guidelines: ["The full back wall is one continuous print across both stations. Use the full wall template, not the halves.", "Print-ready PDF, AI or EPS, with fonts outlined."],
          templates: [tpl("Full Back Wall template, 20 x 8 ft (PDF)", "demo-zone-wrap-full-template.pdf")],
        },
      ],
    }),
    A({
      id: "a_pints",
      name: "Pints and Petabytes",
      venue: "DDN Booth 4211",
      place: "Booth Bar and LED Column",
      usedBy: "Sponsors",
      schedule: [addDays(S, 1), addDays(S, 2)].map((date) => ({ date, start: "16:00", end: "18:00" })),
      guidelines: [],
      fixtures: [
        {
          id: "f_column",
          name: "LED Column",
          kind: "build",
          needsContent: true,
          quantity: 1,
          guidelines: ["We build your loop for the LED Column, 1536 x 1152px per face.", "Check the messaging and the motion, then approve or ask for changes."],
        },
      ],
    }),
    A({
      id: "a_cafe",
      name: "Compute Cafe",
      venue: "DDN Booth 4211",
      place: "Booth Coffee Bar",
      usedBy: "Sponsors",
      schedule: hall(),
      guidelines: [],
      fixtures: [
        {
          id: "f_cafe_tvs",
          name: "Compute Cafe TVs",
          kind: "supply",
          supplies: "loop",
          quantity: 1,
          guidelines: ["One loop plays on all 3 TVs.", "MP4, 1920 x 1080, no audio. 15 to 60 seconds. It plays on repeat all day."],
        },
      ],
    }),
    A({ id: "a_gala", name: "Opening Gala", venue: "DDN Booth 4211", place: "Exhibit Floor", usedBy: "Other", schedule: [{ date: S, start: "19:00", end: "21:00" }], fixtures: [], guidelines: [] }),
    // Convergence
    A({ id: "a_cab", name: "Customer Workshop and CAB", venue: "Convergence", place: "Revel Motor Row, Floors 2 and 3", usedBy: "Other", schedule: [{ date: S, start: "09:00", end: "16:30" }], fixtures: [], guidelines: [] }),
    A({
      id: "a_lightning",
      name: "Lightning Talks",
      venue: "Convergence",
      place: "Revel Motor Row, Main Stage",
      usedBy: "Speakers",
      schedule: [{ date: S, start: "13:00", end: "16:30" }],
      fixtures: [],
      guidelines: ["Lightning talks are 10 minutes, with no Q&A.", "Build at 1920 x 1080 from the Convergence template.", "PowerPoint only.", "Check in at the main stage 15 minutes before your slot."],
      resources: [res("Speaker guidelines (PDF)", "lightning-talks-speaker-guidelines.pdf", "pdf"), res("Presentation template (PPTX)", "ddn-convergence-template.pptx", "pptx")],
    }),
    A({
      id: "a_promenade",
      name: "Partner Promenade",
      venue: "Convergence",
      place: "Revel Motor Row, Ground Floor",
      usedBy: "Sponsors",
      schedule: [{ date: S, start: "13:00", end: "16:30" }],
      guidelines: [],
      fixtures: [{ id: "f_pullup", name: "Pull-up Banner", kind: "build", needsContent: false, quantity: 12, guidelines: ["We design your pull-up in Convergence colors from your brand files.", "You're welcome to bring your own as well."] }],
    }),
    // After Dark
    A({
      id: "a_after",
      name: "After Dark",
      venue: "After Dark",
      place: "Celeste, 111 W Hubbard St",
      usedBy: "Sponsors",
      schedule: [{ date: addDays(S, 1), start: "19:00", end: "23:59" }],
      guidelines: [],
      fixtures: [
        ...[
          ["f_floor1", "Floor 1, The Lounge"],
          ["f_floor2", "Floor 2, Deco Supper Club"],
          ["f_floor3", "Floor 3, The Disco"],
        ].map(([id, name]) => ({
          id,
          name,
          kind: "build" as const,
          needsContent: false,
          quantity: 1,
          proofParts: ["Mirrors", "Coasters", "Table tents", "Gobo"],
          guidelines: ["Mirrors, coasters, table tents and the gobo, signed \"DDN After Dark, supported by\" your name.", "We build it from your brand files and send a proof."],
        })),
        { id: "f_cocktail", name: "Signature Cocktail", kind: "build", needsContent: true, quantity: 1, guidelines: ["A cocktail named for you, on every bar menu and the bar signage.", "Suggest a name, or leave it to us. Tell us any flavor or color to match your brand."] },
        { id: "f_photobooth", name: "Photo Booth", kind: "build", needsContent: true, quantity: 1, guidelines: ["We brand the photo booth frame and the printed strips.", "Tell us any line you'd like on the strip."] },
      ],
    }),
  ];

  const P = (p: Participant) => p;
  const participants: Participant[] = [
    // Admins
    P({ phone: "+1 (312) 555-0101", id: "p_admin_brand", name: "Alex Morgan", title: "Head of Brand", company: "DDN", email: "alex.morgan@example.com", role: "admin", owns: "brand", adminType: "all" }),
    P({ phone: "+1 (312) 555-0102", id: "p_admin_partner", name: "Jordan Reyes", title: "Partner speakers", company: "DDN", email: "jordan.reyes@example.com", role: "admin", owns: "partner", adminType: "speakers" }),
    P({ phone: "+1 (312) 555-0103", id: "p_admin_ddn", name: "Casey Lin", title: "DDN speakers", company: "DDN", email: "casey.lin@example.com", role: "admin", owns: "ddn", adminType: "speakers" }),
    P({ phone: "+1 (312) 555-0104", id: "p_admin_customer", name: "Riley Brooks", title: "Customer speakers", company: "DDN", email: "riley.brooks@example.com", role: "admin", owns: "customer", adminType: "speakers" }),
    P({ phone: "+1 (312) 555-0105", id: "p_admin_events", name: "Taylor Quinn", title: "Events, sponsors", company: "DDN", email: "taylor.quinn@example.com", role: "admin", adminType: "sponsors" }),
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
    { id: "s_conv1", eventId: ev.id, activityId: "a_lightning", title: "Infinia in production", date: S, start: "13:30", end: "13:40", place: "Revel Motor Row, Main Stage", speakerIds: ["sp_natarajan"] },
    { id: "s_conv2", eventId: ev.id, activityId: "a_lightning", title: "Scaling inference data at Helix Data", date: S, start: "13:45", end: "13:55", place: "Revel Motor Row, Main Stage", speakerIds: ["sp_ruiz"] },
    { id: "s_th1", eventId: ev.id, activityId: "a_theater", title: "Stratus Cloud and DDN: managed parallel file systems for AI", date: addDays(S, 1), start: "10:30", end: "10:50", place: "Theater LED Wall", speakerIds: ["sp_whitfield"], requiresPop: true },
    { id: "s_th2", eventId: ev.id, activityId: "a_theater", title: "EXA7: what's new", date: addDays(S, 1), start: "13:00", end: "13:20", place: "Theater LED Wall", speakerIds: ["sp_holt"] },
    { id: "s_th3", eventId: ev.id, activityId: "a_theater", title: "Feeding the GPUs: training at scale", date: addDays(S, 1), start: "14:30", end: "14:50", place: "Theater LED Wall", speakerIds: ["sp_osei"] },
    { id: "s_th4", eventId: ev.id, activityId: "a_theater", title: "Research data pipelines at Northfield", date: addDays(S, 2), start: "11:00", end: "11:20", place: "Theater LED Wall", speakerIds: ["sp_becker"] },
    { id: "s_th5", eventId: ev.id, activityId: "a_theater", title: "Lumen Labs on DDN", date: addDays(S, 2), start: "17:00", end: "17:20", place: "Theater LED Wall", speakerIds: ["sp_park"] },
  ];

  // Speaker packages: each task has its own date.
  const speakerItems = (minutes: string): PackageItem[] => [
    {
      key: "profile",
      type: "profile",
      label: "Speaker profile",
      dueDate: addDays(S, -14),
      per: "speaker",
      slots: ["headshot", "logo_full", "logo_knockout"],
      guidelines: ["We use these for your speaker card, the agenda screens and the name overlay on stage.", "Use the name and title you want on screen."],
    },
    {
      key: "presentation",
      type: "deck",
      label: "Presentation",
      dueDate: addDays(S, -7),
      per: "session",
      guidelines: [`Plan for ${minutes}.`, "Build at 1920 x 1080 from the template in the speaker guidelines.", "PowerPoint only. You can upload a new version up to the due date."],
    },
    { key: "pop_request", type: "pop_form", label: "POP request", dueDate: addDays(S, -14), per: "session", pop: true },
    { key: "pop_delivery", type: "pop_report", label: "Proof of performance", dueDate: addDays(ev.endDate, 14), per: "session", pop: true },
  ];
  const act = (id: string) => activities.find((a) => a.id === id)!;
  const SP = (p: Omit<PackageTemplate, "kind" | "items" | "fixtureIds"> & { fixtureIds: string[]; options?: PackageTemplate["options"] }): PackageTemplate => {
    const all = [...p.fixtureIds, ...(p.options ?? []).flatMap((o) => o.fixtureIds)];
    return { ...p, kind: "sponsor", items: sponsorPackageItems(ev, act(p.activityId), all) };
  };

  const packages: PackageTemplate[] = [
    {
      id: "pk_sp_theater",
      kind: "speaker",
      activityId: "a_theater",
      name: "DDN Booth Theater Session",
      particulars: [
        "A 20 minute slot on the booth theater LED wall",
        "Lav mic, clicker and confidence monitor on stage",
        "Your session recorded and posted to DDN's YouTube channel",
        "A speaker card promoted on DDN's social channels before the show",
        "Your name and session on the booth agenda screens",
      ],
      fixtureIds: [],
      items: speakerItems("15 minutes plus 5 minutes of questions"),
    },
    {
      id: "pk_sp_lightning",
      kind: "speaker",
      activityId: "a_lightning",
      name: "Lightning Talk",
      particulars: ["A 10 minute lightning talk on the Convergence main stage", "A speaker card promoted on DDN's social channels before the show", "Your talk in the Convergence recap video"],
      fixtureIds: [],
      items: speakerItems("10 minutes, no Q&A"),
    },
    SP({
      id: "pk_demo_full",
      activityId: "a_demo",
      name: "Demo Zone Full Takeover",
      samples: [{ id: "smp_demo-zone-full", href: `${basePath}/resources/sample-demo-zone-full.png` }, { id: "smp_demo-station", href: `${basePath}/resources/sample-demo-station.png` }],
      perDay: true,
      particulars: ["Both demo stations, all day", "Both demo zone screens", "The full back wall, one continuous print in your artwork"],
      fixtureIds: ["f_tv_left", "f_tv_right", "f_wrap_full"],
    }),
    SP({
      id: "pk_demo_half",
      activityId: "a_demo",
      name: "Demo Zone Half Takeover",
      perDay: true,
      samples: [{ id: "smp_demo-zone", href: `${basePath}/resources/sample-demo-zone.png` }, { id: "smp_demo-zone-full", href: `${basePath}/resources/sample-demo-zone-full.png` }, { id: "smp_demo-station", href: `${basePath}/resources/sample-demo-station.png` }],
      particulars: ["One demo station, all day", "One demo zone screen", "Half of the demo zone wrap, in your artwork"],
      fixtureIds: [],
      optionLabel: "Side",
      options: [
        { name: "Left", fixtureIds: ["f_tv_left", "f_wrap_left"] },
        { name: "Right", fixtureIds: ["f_tv_right", "f_wrap_right"] },
      ],
    }),
    SP({
      id: "pk_column",
      activityId: "a_pints",
      name: "LED Column",
      samples: [{ id: "smp_led-column", href: `${basePath}/resources/sample-led-column.png` }, { id: "smp_led-column-2", href: `${basePath}/resources/sample-led-column-2.png` }],
      particulars: ["A loop built by DDN on the LED Column during Pints and Petabytes", "Your name on the Pints and Petabytes signage"],
      fixtureIds: ["f_column"],
    }),
    SP({
      id: "pk_cafe",
      activityId: "a_cafe",
      name: "Compute Cafe Sponsor",
      samples: [{ id: "smp_compute-cafe", href: `${basePath}/resources/sample-compute-cafe.png` }, { id: "smp_compute-cafe-menu", href: `${basePath}/resources/sample-compute-cafe-menu.png` }],
      perDay: true,
      particulars: ["Your loop on the 3 Compute Cafe TVs, all day", "Your name on the coffee menu"],
      fixtureIds: ["f_cafe_tvs"],
    }),
    SP({
      id: "pk_promenade",
      activityId: "a_promenade",
      name: "Partner Table",
      samples: [{ id: "smp_pull-up", href: `${basePath}/resources/sample-pull-up.png` }, { id: "smp_partner-table", href: `${basePath}/resources/sample-partner-table.png` }],
      particulars: ["A partner table on the Partner Promenade, 1pm to 4:30pm", "A pull-up banner in Convergence colors, made by DDN", "Your logo on the Convergence partner wall and landing page"],
      fixtureIds: ["f_pullup"],
    }),
    ...([
      ["1", "The Lounge", "60 seated"],
      ["2", "Deco Supper Club", "50 to 60 seated"],
      ["3", "The Disco", "75 to 90 standing"],
    ] as const).map(([n, room, cap]) =>
      SP({
        id: `pk_floor${n}`,
        activityId: "a_after",
        name: `Floor ${n} Sponsor`,
        particulars: [`Floor ${n} at Celeste, ${room}, ${cap}`, "Signed \"DDN After Dark, supported by\" your name", "Your logo on the mirrors, coasters, table tents and gobo"],
        fixtureIds: [`f_floor${n}`],
        samples: [{ id: "smp_after-dark-floor", href: `${basePath}/resources/sample-after-dark-floor.png` }, { id: "smp_after-dark-coasters", href: `${basePath}/resources/sample-after-dark-coasters.png` }],
      })
    ),
    SP({
      id: "pk_cocktail",
      activityId: "a_after",
      name: "Signature Cocktail",
      particulars: ["A cocktail named for you on every floor's bar", "Your name on the bar menus and signage"],
      fixtureIds: ["f_cocktail"],
      samples: [{ id: "smp_signature-cocktail", href: `${basePath}/resources/sample-signature-cocktail.png` }, { id: "smp_signature-cocktail-2", href: `${basePath}/resources/sample-signature-cocktail-2.png` }],
    }),
    SP({
      id: "pk_photobooth",
      activityId: "a_after",
      name: "Photo Booth Sponsor",
      particulars: ["The branded photo booth on the rooftop", "Your line on every printed strip"],
      fixtureIds: ["f_photobooth"],
      samples: [{ id: "smp_photo-booth", href: `${basePath}/resources/sample-photo-booth.png` }, { id: "smp_photo-booth-2", href: `${basePath}/resources/sample-photo-booth-2.png` }],
    }),
  ];

  const sponsorships: Sponsorship[] = [
    { id: "sh_stratus_demo", eventId: ev.id, activityId: "a_demo", packageId: "pk_demo_half", option: "Left", date: addDays(S, 1), sponsor: "Stratus Cloud", particulars: [], contactIds: ["sc_ng", "sc_carter"], onSiteContact: "Taylor Quinn, DDN events", requiresPop: true },
    { id: "sh_stratus_prom", eventId: ev.id, activityId: "a_promenade", packageId: "pk_promenade", sponsor: "Stratus Cloud", particulars: [], contactIds: ["sc_ng"], onSiteContact: "Taylor Quinn, DDN events", requiresPop: true },
    { id: "sh_vector_prom", eventId: ev.id, activityId: "a_promenade", packageId: "pk_promenade", sponsor: "Vector Compute", liaisonId: "p_admin_partner", particulars: ["Two Convergence screens for Vector Compute content"], contactIds: ["sc_chen"], onSiteContact: "Taylor Quinn, DDN events", requiresPop: true },
    { id: "sh_contoso_col", eventId: ev.id, activityId: "a_pints", packageId: "pk_column", sponsor: "Contoso Systems", particulars: [], contactIds: ["sc_brandt"] },
    { id: "sh_vantage_cafe", eventId: ev.id, activityId: "a_cafe", packageId: "pk_cafe", date: addDays(S, 1), sponsor: "Vantage Networks", particulars: [], contactIds: ["sc_ortiz"] },
    { id: "sh_northwind_demo", eventId: ev.id, activityId: "a_demo", packageId: "pk_demo_full", date: addDays(S, 2), sponsor: "Northwind Compute", particulars: [], contactIds: ["sc_haddad"], requiresPop: true },
    { id: "sh_northwind_booth", eventId: ev.id, activityId: "a_after", packageId: "pk_photobooth", sponsor: "Northwind Compute", particulars: [], contactIds: ["sc_haddad"], requiresPop: true },
    { id: "sh_contoso_floor", eventId: ev.id, activityId: "a_after", packageId: "pk_floor3", sponsor: "Contoso Systems", particulars: [], contactIds: ["sc_brandt"] },
  ];

  // ---- Tasks, generated from the packages ----
  let n = 0;
  const nextId = () => `d${++n}`;
  const ctx = { events: [ev], activities, packages, participants, sessions, sponsorships, deliverables: [] as Deliverable[] };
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
  // Reviews are per upload. Approving marks every piece; sending back marks one piece (the last, unless named) and approves the rest.
  const status = (d: Deliverable, s: Deliverable["status"], by: string, at: string, comment?: string, pieceKey?: string) => {
    const pieces = reviewPieces(d);
    if (pieces.length && (s === "approved" || s === "approved_with_changes" || s === "changes_requested")) {
      const target = s === "changes_requested" ? (pieces.find((p) => p.key === pieceKey) ?? [...pieces].reverse().find((p) => p.sub)) : undefined;
      for (const p of pieces) {
        if (!p.sub) continue;
        const st = s === "changes_requested" ? (p === target ? "changes_requested" : "approved") : s;
        p.sub.review = { status: st, note: p === target || (s === "approved_with_changes" && p === pieces[pieces.length - 1]) ? comment : undefined, by, at };
      }
      d.status = rollUpReviews(d);
    } else d.status = s;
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
  status(d, "changes_requested", "p_admin_brand", ago(6), "The full color logo and guidelines are good. The white logo is the color mark on a transparent background. We need an all-white version.", "logo_knockout");
  d.reopened = true;
  d = find("sh_stratus_demo", "demo_content");
  submit(d, "sc_carter", { kind: "form", fields: { Setup: "Own laptop", Equipment: "MacBook Pro, USB-C to HDMI", Staff: "Ben Carter, plus one SE each day" } }, ago(3));
  status(d, "approved", "p_admin_events", ago(2));
  d = find("sh_stratus_prom", "proof");
  submit(d, "p_admin_brand", file("Convergence_PullUp_StratusCloud_v1.pdf", 3_200_000, "application/pdf"), ago(1, 15), true);
  d.status = "proof_ready";

  // Vector Compute: brand files approved, POP request with exact wording.
  d = find("sh_vector_prom", "brand_kit");
  submit(d, "sc_chen", file("VectorCompute_logo_horizontal.ai", 1_100_000, "application/postscript"), ago(12), false, "logo_full");
  submit(d, "sc_chen", file("VectorCompute_logo_horizontal_white.ai", 1_000_000, "application/postscript"), ago(12), false, "logo_knockout");
  submit(d, "sc_chen", { kind: "link", url: "https://box.example.com/vector-compute-brand" }, ago(12), false, "guidelines");
  status(d, "approved", "p_admin_brand", ago(11), "Current marks. Good.");
  d = find("sh_vector_prom", "pop_form");
  submit(d, "sc_chen", { kind: "form", fields: { Request: "A wide shot of our Promenade table with people at it. We also need the Convergence screen showing our 'Accelerated by Vector Compute' slide, and the host saying \"Partner Promenade, accelerated by Vector Compute\" in the welcome. Those exact words are in our contract." } }, ago(4));
  status(d, "approved", "p_admin_events", ago(3));

  // Contoso: brand files in, LED Column messaging in, waiting on DDN.
  d = find("sh_contoso_col", "brand_kit");
  submit(d, "sc_brandt", file("contoso_logo.eps", 640_000, "application/postscript"), ago(5), false, "logo_full");
  submit(d, "sc_brandt", file("contoso_logo_white.eps", 610_000, "application/postscript"), ago(5), false, "logo_knockout");
  submit(d, "sc_brandt", file("Contoso_Brand_Guidelines_2026.pdf", 8_400_000, "application/pdf"), ago(5), false, "guidelines");
  d.status = "submitted";
  d = find("sh_contoso_col", "content_brief");
  submit(d, "sc_brandt", { kind: "form", fields: { Messaging: "Headline: Contoso and DDN, data at the speed of AI. Show our new Atlas server render if it fits." } }, ago(4));
  submit(d, "sc_brandt", file("Contoso_Atlas_render.png", 4_200_000, "image/png", 3840, 2160), ago(4));
  d.status = "submitted";

  // Contoso Floor 3: four pieces to approve. Mirrors approved, gobo waiting on them.
  d = find("sh_contoso_floor", "proof");
  submit(d, "p_admin_brand", file("AfterDark_F3_Mirrors_Contoso_v1.pdf", 1_400_000, "application/pdf"), ago(3, 14), true);
  d.submissions[d.submissions.length - 1].part = "Mirrors";
  submit(d, "p_admin_brand", file("AfterDark_F3_Gobo_Contoso_v1.png", 900_000, "image/png", 2048, 2048), ago(1, 16), true);
  d.submissions[d.submissions.length - 1].part = "Gobo";
  d.partStatus = { Mirrors: "approved", Gobo: "proof_ready" };
  d.status = "proof_ready";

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

  return { version: STATE_VERSION, events: [ev], activities, participants, sessions, packages, sponsorships, deliverables, log, links: [] };
}
