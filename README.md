# DDN Event Resource Center (POC)

One place where every speaker and sponsor sees what they get, what they owe us, and when it's due. Built from the [v1 brief](https://claude.ai/artifact/RtLh1tMCj3XGWx7gjKsTZR).

This is a proof of concept. The data is sample data from SC26 Chicago, kept in your browser. No email is sent. Use "Reset demo data" in the top banner to start over.

## Try it

Sign in from the demo accounts list, or type a sample email (for example `dana.whitfield@example.com`) to see the magic link step. Signed in as Alex Morgan, the amber "View as" menu switches to anyone else. It's temporary and only Alex has it (`ViewSwitcher` in `src/components/app-shell.tsx`).

Admins:

- Alex Morgan: sponsors and speakers
- Taylor Quinn: sponsor admin
- Jordan Reyes, Casey Lin, Riley Brooks: speaker admins for partner, DDN and customer speakers

## Admin tabs

- **Agenda.** Sessions, show hours, Convergence and After Dark by day, with their sponsors. Add or edit sessions here and export the CSV.
- **Sponsors.** One card per sponsor. Each sponsor page shows each area with what's included and what we need, then brand files, then proof of performance if the sponsor asked for it.
- **Speakers.** Grouped by location, sorted by time, with the speaker type. Each speaker has a page with their sessions.
- **All items.** Every task in one list, for chasing.
- **Admin.** The event (mark it wrapped to open POP), the directory, packages and the activity log.

## What sponsors and speakers see

Sponsors get one card for their company. Each area leads with what's included, then the tasks. Speakers get one card per session: what's included, a speaker guidelines popup with the PDF and templates, then their tasks.

## Tasks

- **Brand files.** Full color logo, white logo, and brand guidelines (upload or link). One task per sponsor, used for all their areas.
- **Speaker profile.** Name and title, headshot, and company logos in one task. DDN speakers skip the logos.
- **Presentation.** PowerPoint only.
- **Demo setup.** The sponsor picks "bring our own laptop" or "play a loop", and tells us who's staffing the station.
- **Proofs.** We post a proof and the sponsor approves it or asks for changes.
- **Proof of performance.** Only for sponsors tagged "requires POP". One line before the show on what they need to see, then we post photos and video after it. The delivery stays locked until the event wraps.

Each task shows its own guidelines.

## Files

Uploads are checked when they arrive:

- Presentation: PPTX or PPT
- Headshot: JPG or PNG, at least 2048 x 2048px
- Logos: SVG, AI or EPS as they are, or PNG at 2048px or more on the longest edge

Files are kept in the browser (IndexedDB) so they can be opened. Images, video and PDFs preview in place and other files download. People can delete their own files until the task locks or is approved. Admins can delete any file. The sample files in the demo data have nothing to open.

## Packages

A package sets what a sponsor or speaker gets and what they owe. Sponsor admins edit sponsor packages and speaker admins edit speaker packages. Adding a task to a package adds it for everyone already on it. Removing one leaves it in place for them.

## Seed data

`src/lib/seed.ts`. SC26 activities and venues (Booth 4211, Revel Motor Row, Celeste) with placeholder people and sponsors. Dates move on every reset so the show is about three weeks out and some items are overdue. The speaker guideline PDFs and templates in `public/resources` are samples.

## Run locally

```bash
npm install
npm run dev
```

## Deploy

Pushing to `main` builds a static export and deploys it to GitHub Pages (`.github/workflows/deploy.yml`). In the repo settings, set the Pages source to "GitHub Actions". A Pages site can be opened by anyone with the link.

## Stack

Next.js (static export), ShadCN components, Tailwind. Next step for a working v1 is Supabase for the database, magic link sign-in, file storage and scheduled reminders.
