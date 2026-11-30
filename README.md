# DDN Event Resource Center (POC)

One web app where every speaker and sponsor sees what they owe DDN, by when, and where it stands. Built against the [v1 brief](https://claude.ai/artifact/RtLh1tMCj3XGWx7gjKsTZR).

This is a proof of concept. All data is mock data, seeded from SC26 Chicago and stored in the browser (localStorage). Nothing is uploaded, and no email is sent. "Reset demo data" in the top banner restores the sample.

## Try it

Sign in from the demo accounts list, or enter a seeded email (for example `dana.whitfield@example.com`) to see the magic-link step.

- **Admin** (Alex, Jordan, Casey, Riley):
  - **Sponsors**: one card per sponsor. Each sponsor page has brand files (logos, guidelines, asked once) then a section per area (Demo zone, Convergence…).
  - **Speakers**: sessions by day, each with its speakers and their items. Edit time, place or speakers on the fly. CSV export of sessions with deck links.
  - **All items**: the flat list, filterable, for chasing.
  - **Admin**: directory with sign-in links, activity log, package templates.
- **Speaker** (Dana Whitfield, Lena Park…): one card per session with guidelines and the items owed.
- **Sponsor contact** (Rachel Ng, Omar Haddad…): one card for the sponsor, broken down by area, with proofs to approve.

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
