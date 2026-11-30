# DDN Event Resource Center (POC)

One web app where every speaker and sponsor sees what they owe DDN, by when, and where it stands. Built against the [v1 brief](https://claude.ai/artifact/RtLh1tMCj3XGWx7gjKsTZR).

This is a proof of concept. All data is mock data, seeded from SC26 Chicago and stored in the browser (localStorage). Nothing is uploaded, and no email is sent. "Reset demo data" in the top banner restores the sample.

## Try it

Sign in from the demo accounts list, or enter a seeded email (for example `dana.whitfield@example.com`) to see the magic-link step.

- **Admin** (Graeme, Yvonne, Selma, Katie): deliverables board with filters, review and comments, proof posting, reopen and due date changes, schedule editing, CSV export, sponsors, people with invite links, activity log.
- **Speaker** (Dana Whitfield, Lena Park…): session, guidelines, and the items owed, nearest deadline first.
- **Sponsor contact** (Rachel Ng, Omar Haddad…): package particulars, items owed, proofs to approve.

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

`src/lib/seed.ts`. SC26 activities, venues and partners (Booth 4211, Revel Motor Row, Celeste). Speaker and contact names are placeholders. Dates shift on every reset so the show is always about 3 weeks out and some items are overdue. Packages and deliverables per package are a first guess, pending the brief's open decision.

## Run locally

```bash
npm install
npm run dev
```

## Deploy

Pushing to `main` builds a static export and deploys it to GitHub Pages (`.github/workflows/deploy.yml`). In the repo settings, set Pages source to "GitHub Actions". Pages on a private repo needs a paid GitHub plan.

## Stack

Next.js (static export), ShadCN components, Tailwind. Next step for a working v1: Supabase for Postgres, magic-link auth, file storage and scheduled jobs.
