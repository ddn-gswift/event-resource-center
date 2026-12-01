# DDN Event Resource Center (POC)

One place where every speaker and sponsor sees what they get, what they owe us, and when it's due. Built from the [v1 brief](https://claude.ai/artifact/RtLh1tMCj3XGWx7gjKsTZR).

This is a proof of concept. The data is sample data from SC26 Chicago, kept in your browser. No email is sent. Use "Reset demo data" in the top banner to start over.

## Try it

Sign in from the demo accounts list, or type a sample email (for example `dana.whitfield@example.com`) to see the magic link step. Signed in as Alex Morgan, the amber "View as" menu switches to anyone else. It's temporary and only Alex has it (`ViewSwitcher` in `src/components/app-shell.tsx`).

Admins:

- Alex Morgan: sponsors and speakers
- Taylor Quinn: sponsor admin
- Jordan Reyes, Casey Lin, Riley Brooks: speaker admins for partner, DDN and customer speakers

## How it fits together

Venue, then activity, then fixtures, then packages, then tasks.

- **Activity.** Something that happens at a venue, on its own days and times: Booth theater runs Tue to Thu, 10am to 6pm. Activities are for sponsors, for speakers, or agenda only (Customer Workshop and CAB). An activity can't be deleted while sessions or sponsors are in it.
- **Fixture.** A physical thing in a sponsor activity, with a quantity. Fixtures can share space: the demo zone's full back wall and its left and right halves can't be sold together, and each has its own template. "They supply" means the sponsor sends artwork (with our template), a video loop, or a screen setup (loop, own laptop or Mac mini). "We build" means DDN makes it, with an optional "Messaging and graphics" task first, then a proof.
- **Package.** What's sold: what's included, which fixtures, and a due date for every task. Options cover versions of a package, like the demo zone half takeover on the left or the right. Packages can't oversell a fixture.
- **Sample images** sit on each package: mockups or photos of what the sponsor gets. Sponsors see them with what's included. Uploads in this POC stay in the browser that added them.
- **Tasks** come from the package. Every sponsorship adds brand files (once per sponsor) and, for sponsors tagged Requires POP, a POP request and proof of performance.

## Admin tabs

- **Agenda.** Each day, by venue, then activity, with Everything, Sponsorships and Sessions views. Each activity shows its hours, the sponsors in it (with the option, like "Left") and its sessions. Add a session or a sponsorship from here. Names open the sponsor or speaker page.
- **All items.** Every task, opening on what needs action: overdue tasks and tasks with DDN.
- **Setup.** Super admin only for now. Event (dates, time zone, the note under package images, the wrap switch for POP), Activities (where and when), Fixtures (what can be sold at each activity, how many, and what shares space), Packages (fixtures assembled into what's sold), People and the Activity log. Editing opens in a panel on the right.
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
- **Messaging and graphics.** What a "we build" fixture should say, plus any graphics.
- **Reviews.** DDN reviews each upload on its own: Approve, Approve with edits, or Send back with a note. The task's status follows: anything sent back means changes requested; every upload approved means approved, or approved with edits if any were. There is no status dropdown except on proofs.
- **Proofs.** We post a proof and the sponsor approves it or asks for changes. A "we build" fixture can list pieces to proof separately (After Dark floors: mirrors, coasters, table tents, gobo). The task holds one proof per piece, each approved on its own, and is done when every piece is approved.
- **Proof of performance.** A POP request before the show, with room for exact slides or wording and up to 3 reference images. Admins can upload and send POP any time. Sponsors and speakers see it once the event is marked wrapped.

Each task shows its own guidelines. Sessions have to fit inside their activity's times, and sessions in the same activity can't overlap.

## Files

Uploads are checked when they arrive:

- Presentation: PPTX or PPT
- Headshot: JPG or PNG, at least 2048 x 2048px
- Logos: SVG, AI or EPS as they are, or PNG at 2048px or more on the longest edge

Files are kept in the browser (IndexedDB) so they can be opened. Images, video and PDFs preview in place and other files download. People can delete their own files until the task locks or is approved. Admins can delete any file. The sample files in the demo data have nothing to open.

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

Next.js (static export), ShadCN components, Tailwind. Next step for a working v1 is Supabase for the database, magic link sign-in, file storage and scheduled reminders.

## Times

The event stores an IANA time zone (for example America/Chicago). Every date is YYYY-MM-DD and every time HH:mm, local to that zone, so sessions and activity times can be turned into calendar invites later without conversion.
