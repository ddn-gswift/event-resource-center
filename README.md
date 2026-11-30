# DDN Event Resource Center (POC)

One web app where every speaker and sponsor sees what they owe DDN, by when, and where it stands. Built against the [v1 brief](https://claude.ai/artifact/RtLh1tMCj3XGWx7gjKsTZR).

This is a proof of concept. All data is mock data, seeded from SC26 Chicago and stored in the browser (localStorage). Nothing is uploaded, and no email is sent. "Reset demo data" in the top banner restores the sample.

## Try it

Sign in from the demo accounts list, or enter a seeded email (for example `dana.whitfield@example.com`) to see the magic-link step.

- **Admin**: Alex (sponsors and speakers), Taylor (sponsor admin), Jordan, Casey, Riley (speaker admins, one per speaker group).
  - **Agenda** (first tab): everything in time order. Sessions, show hours, Convergence and After Dark with their sponsors. Edit or add sessions, export CSV.
  - **Sponsors**: one card per sponsor. Brand files once, a section per area, then proof of performance, which stays locked until the event wraps.
  - **Speakers**: by person, grouped by speaker group and owner. Each speaker has a page with their sessions and items.
  - **All items**: the flat list, for chasing.
  - **Admin**: event (mark wrapped to open POP), directory, packages, activity log.
- **Speaker** (Dana Whitfield, Lena Park…): one card per session with guidelines and the items owed.
- **Sponsor contact** (Rachel Ng, Omar Haddad…): one card for the sponsor, broken down by area, with proofs to approve and POP files once sent.

**Files**: uploads are kept in the browser (IndexedDB) so they can be opened. Images, video and PDFs preview in place, everything else downloads. Anyone can delete their own file until the item locks or is approved. Admins can delete any file. Seeded sample files have nothing to open.

**Brand files**: one item with full color logo, knockout (white) logo, and brand guidelines (upload or link). Asked once per sponsor. Speakers from outside DDN get "Company logos" with the two logos.

**Packages**: sponsor admins edit sponsor packages, speaker admins edit speaker packages, "all" admins edit both. Items added to a package flow to everyone already on it. Removed items stay on existing sponsors and speakers.

**Temporary view switcher:** signed in as Alex Morgan, the amber "View as" menu in the header switches to any admin, speaker or sponsor contact, and back. Remove before real use (`ViewSwitcher` in `src/components/app-shell.tsx`).

## What's real vs mocked

| Brief | POC |
| --- | --- |
| Magic link login | Simulated. The link that would be emailed is shown on screen. Links work once. |
| File uploads | QC runs on the real file in the browser (type, size, pixel dimensions). Only the file details are kept, not the file. |
| Email reminders | Out of v1. |
| Database | localStorage, shaped like the planned Supabase tables (`src/lib/types.ts`). |

## QC rules

- Deck: PPTX or PPT only.
- Headshot: JPG or PNG, at least 2048 x 2048px.
- Logos: two per company, full color and knockout (white). SVG, AI or EPS pass as is. PNG must be at least 2048px on the longest edge. JPG is refused.
- Video loops, artwork, brand guidelines: upload or link (Suite, Box, Drive).

Rules live in `src/lib/rules.ts`.

## Seed data

`src/lib/seed.ts`. SC26 activities and venues (Booth 4211, Revel Motor Row, Celeste). All people and sponsor names are placeholders. Dates shift on every reset so the show is always about 3 weeks out and some items are overdue. Packages and deliverables per package are a first guess, pending the brief's open decision.

## Run locally

```bash
npm install
npm run dev
```

## Deploy

Pushing to `main` builds a static export and deploys it to GitHub Pages (`.github/workflows/deploy.yml`). In the repo settings, set Pages source to "GitHub Actions". Pages on a private repo needs a paid GitHub plan.

## Stack

Next.js (static export), ShadCN components, Tailwind. Next step for a working v1: Supabase for Postgres, magic-link auth, file storage and scheduled jobs.
