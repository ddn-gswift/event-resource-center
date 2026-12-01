# DDN Event Resource Center (POC)

One place where every speaker and sponsor sees what they get, what they owe us, and when it's due. Built from the [v1 brief](https://claude.ai/artifact/RtLh1tMCj3XGWx7gjKsTZR).

This is a proof of concept. The data is sample data from SC26 Chicago, kept in your browser. No email is sent. Use "Reset demo data" in the top banner to start over.

## Try it

Sign in with a personal link (`/auth/?token=...`). Admins make one for anyone with "Copy follow-up email" or the link button in People. Signed in as Alex Morgan, the amber "View as" menu switches to anyone else. It's temporary and only Alex has it (`ViewSwitcher` in `src/components/app-shell.tsx`).

Admins:

- Alex Morgan: sponsors and speakers
- Taylor Quinn: sponsor admin
- Jordan Reyes, Casey Lin, Riley Brooks: speaker admins for partner, DDN and customer speakers

## How it fits together

Event, then activities, then experiences, then packages and tasks.

- **Event.** The show: SC26, GTC. Dates and time zone.
- **Activity.** A DDN-named part of the event at one venue, with the venue name and address: DDN Booth (McCormick Place), Convergence (Revel Motor Row), After Dark (Celeste). The agenda groups by activity.
- **Experience.** What happens within an activity, on its own days and times, at a spot in the venue: Lightning Talks on the Main Stage, the DDN Demo Zone in Booth 4211. Experiences hold sessions or sponsorships, or are agenda only (Customer Workshop and CAB).
- **Space.** What sponsor packages use up at an experience. A named spot is sold once (Left Station, Floor 2). A pool can be sold as many times as its count (Partner Tables, 12).
- **Package.** What's sold, written like the prospectus: what's included, images, and how it's sold. Once for the event, or by the day. It takes one space picked when the sponsor is added, every space (a full takeover), or no space. A full takeover on Tuesday blocks both halves on Tuesday; a half on Tuesday blocks the full takeover on Tuesday.
- **Tasks.** Each package lists the sponsor's tasks directly: artwork (with a template, and a different template per space where needed, like each After Dark floor), video loop, screen setup, messaging and graphics, proof (optionally in pieces). Each has its own due date and guidelines. Brand files (once per sponsor) and POP (for sponsors tagged as needing it) are added to every sponsor package.
- **First pick.** A sponsorship can be marked First pick, so the events team knows who chooses placement first.

## Admin tabs

- **Agenda.** Each day, by venue, then activity, with Everything, Sponsorships and Sessions views. Each activity shows its hours, the sponsors in it (with the option, like "Left") and its sessions. Add a session or a sponsorship from here. Names open the sponsor or speaker page.
- **All items.** Every task, opening on what needs action: overdue tasks and tasks with DDN.
- **Setup.** Super admin only for now. Event (dates, time zone, the note under package images, the wrap switch for POP), Activities (with venue name and address), Experiences (where in the venue, when, and their spaces), Packages (how each is sold and its tasks), People and the Activity log. Editing opens in a panel on the right.
- **People** (in Setup). Click anyone to edit them or remove them. Removing someone takes them off their sessions and sponsorships, unless they are the only speaker or the only contact.
- **DDN liaison.** Each sponsor and each speaker has a DDN liaison, shown to them with email and phone. Speakers default to the admin who owns their group; sponsors default to the sponsors admin. Change it on the sponsor or speaker page.
- **Follow-up email.** On each sponsor and speaker page, "Copy follow-up email" writes an email for one person: what's overdue, what's ready to review, what's due in the next 14 days, and their own sign-in link. Edit it, copy it, or open it in your mail app. The app sends nothing itself.

## What sponsors and speakers see

Sponsors get their brand files first, then a block per package: what's included, then their tasks. Speakers get a card per session: what's included, their tasks and a speaker guidelines popup, then the agenda for their location on the days they speak.

Their tasks show one of four states: To do, With DDN, Done or Overdue. Admins see the full review status.

## Tasks

- **Brand files.** Full color logo, white logo, and brand guidelines (upload or link). One task per sponsor, used for all their packages.
- **Speaker profile.** Name and title, headshot, and company logos in one task. DDN speakers skip the logos.
- **Presentation.** PowerPoint only.
- **Artwork.** Print files back on our template, which downloads from the task.
- **Screen setup.** Play a loop, bring a laptop, or use our Mac mini.
- **Video loop.** One loop, like the 3 Compute Cafe TVs.
- **Messaging and graphics.** What something DDN makes should say, plus any graphics.
- **Reviews.** DDN reviews each upload on its own: Approve, Approve with edits, or Send back with a note. The task's status follows: anything sent back means changes requested; every upload approved means approved, or approved with edits if any were. There is no status dropdown except on proofs.
- **Proofs.** We post a proof and the sponsor approves it or asks for changes. A proof task can be split into pieces (After Dark floors: mirrors, coasters, table tents, gobo). The task holds one proof per piece, each approved on its own, and is done when every piece is approved.
- **Proof of performance.** A POP request before the show, with room for exact slides or wording and up to 3 reference images. Admins can upload and send POP any time. Sponsors and speakers see it once the event is marked wrapped.

Each task shows its own guidelines. Sessions have to fit inside their activity's times, and sessions in the same activity can't overlap.

## Files

Uploads are checked when they arrive:

- Presentation: PPTX or PPT
- Headshot: JPG or PNG, at least 2048 x 2048px
- Logos: SVG, AI or EPS as they are, or PNG at 2048px or more on the longest edge

Files are kept in Supabase Storage (bucket `uploads`). Images, video and PDFs preview in place and other files download. People can delete their own files until the task locks or is approved. Admins can delete any file. The sample files in the demo data have nothing to open.

## Seed data

`src/lib/seed.ts`. SC26 and GTC style activities (demo zone, Pints and Petabytes, Compute Cafe, Partner Promenade, After Dark, booth theater, Lightning Talks) with placeholder people and sponsors. Dates move on every reset so the show is about three weeks out and some items are overdue. The speaker guideline PDFs, templates and the demo zone wrap template in `public/resources` are samples.

## Run locally

```bash
npm install
npm run dev
```

## Deploy

Pushing to `main` builds a static export and deploys it to GitHub Pages (`.github/workflows/deploy.yml`). In the repo settings, set the Pages source to "GitHub Actions". A Pages site can be opened by anyone with the link.

## Stack

Next.js (static export), ShadCN components, Tailwind, Supabase.

## Supabase

- **Setup.** Run `supabase/setup.sql` in the Supabase SQL Editor. It makes the tables, access rules and the `uploads` bucket, loads the sample data and prints the first sign-in link. Turn on anonymous sign-ins (Authentication, Sign In / Providers). Rebuild it after changing the schema or sample data with `python3 scripts/build-setup-sql.py`.
- **Tables.** One per kind of record (events, activities, experiences, participants, sessions, packages, sponsorships, deliverables, log_entries), each row `{ id, data }` in the app's own shape. The app changes state in memory and writes the changed rows (`push` in `src/lib/store.tsx`).
- **Sign-in.** A personal link signs the browser in anonymously, then `claim_link` ties it to one participant. Links can be used again and stop working when the person is removed.
- **Access.** Row level security in `supabase/schema.sql`. Admins see everything. Speakers see their sessions and tasks. Sponsor contacts see their company's sponsorships and tasks. Only admins change role, company or email.
- **Reset.** Super admins can reset to the sample data from the banner. Sign-in links keep working.

## Times

The event stores an IANA time zone (for example America/Chicago). Every date is YYYY-MM-DD and every time HH:mm, local to that zone, so sessions and activity times can be turned into calendar invites later without conversion.
