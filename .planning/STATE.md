---
gsd_state_version: '1.0'
status: milestone-complete
progress:
  total_phases: 5
  completed_phases: 5
  total_plans: 0
  completed_plans: 0
  percent: 100
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-11-17)

**Core value:** Reliable daily care tracking plus a trustworthy central record for each cat
**Current focus:** Accounts and a backend (vendor undecided), and the shared product catalog the food charts now depend on

## Current Position

Phase: 5 of 5 — all delivered through quick tasks
Plan: n/a
Status: Milestone complete; next work is unplanned (see ROADMAP.md "Next")
Last activity: 2026-11-26 — Accounts Stage 1 done: async storage behind
lib/householdStore.ts, deletions kept as tombstones (backup schema 2), a
household id on every record

Progress: [██████████] 100%

## Performance Metrics

**Velocity:**
- Total plans completed: 0
- Average duration: - min
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: -

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- Roadmap: List view (CARE-03/04) and export/import (DATA-01/02/03) kept as two vertical-slice phases rather than split further — research explicitly warns against shipping export without import (Pitfall 1), and splitting list-view-without-filtering would produce a thin, single-requirement phase.
- Roadmap: Research's suggested "Owner View hardening" phase was dropped — REQUIREMENTS.md explicitly moved "Comprehensive test-suite / broad hardening pass" to Out of Scope this milestone, and the two known bugs it targeted (GPS precision, recurrence end-date validation, monthly rollover) were already fixed same-day as part of codebase mapping.

### Pending Todos

Next up, agreed with Heidi 2026-10-27:

- **Example household: done 2026-10-27.** Six cat tree characters (Biscuit,
  Noodle, Miso, Pepper, Mochi, Pickle), in memory only, view only, ended by the
  first real cat. The home tree's labels now sit on those cats' spots.
- **Help button on each page: done 2026-10-28.** A "?" by the heading of My
  Cats, Schedule, Health, My Items and Back up & restore opens short notes on
  the page and can switch it to a preview of the example household, which
  the sticky banner ends.
- **Declined for now:** a UI to restore the automatic backups of unreadable data.

- **Drawn portraits: done 2026-10-28, tuned 2026-10-30.** Every cat without a
  photo gets a portrait painted from the pose and coat layers in
  `public/images/portraits/` (see CLAUDE.md). Line weight and the black coat
  tone were adjusted by eye on 2026-10-30; the stretch-up pose is still spare.
- **Health charts: 2026-10-30.** Charts draw at one unit per pixel with a
  capped height, sit two across from the xl breakpoint with the weight pair in
  the left column, and every metric with data is on by default.
- **Food charts from label facts: 2026-10-30.** Food is charted in grams
  (default), cups and calories a day. A meal is stored exactly as written
  (cans, cups, g, oz, tbsp) and points at a catalog product; the product's
  label facts (net weight per can, grams per cup, calories and their basis)
  do the conversion at chart time (`lib/foodConversion.ts`). A cat with any
  serving that cannot be converted is left off that chart and named under
  it. A can never converts to cups. Facts are normalised at every entry
  point (`lib/foodFacts.ts`). The example household carries dummy facts;
  the real source is the shared product catalog, which does not exist yet.
  Products record `source` and `review` for when owner-added entries need
  checking before joining it — nothing acts on those flags yet.
- **Open for later:** a Calories chart is in but the kcal basis has no
  per-cat daily target (deliberately — no health prescriptions).
- **Food chart fixes: done 2026-11-20.** A cat left off a food chart links
  straight to the fix — "Fill in its label" opens the food on My Items,
  "Choose the food" opens the feeding on Schedule — and a chart where no cat
  converts still shows, with the reasons, instead of disappearing. My Items
  marks foods whose label is missing facts (`labelFactsGaps`), the same check
  a shared catalog can use before accepting an owner's product for review.

- **Old avatar system removed 2026-10-28.** The canvas cat-head avatars,
  `lib/avatar/` and `public/art-assets/` are gone; a cat without a photo now
  shows the tree cat nearest its colour (`lib/catPicture.ts`).

Elsewhere:

- Derived values now show on the cat profile and card. Nothing else surfaces
  `effectiveEnergy` yet.
- The repo is still private and undeployed. Vercel is chosen for hosting,
  Firebase intended for the backend when accounts and photo storage are needed.

### Blockers/Concerns

- CI now checks lint, typecheck, tests and the build on every push to main.
  `npm run build` passes locally as of 2026-10-26 (Next 16.4.3).
- Accounts and the shared catalog are blocked on the backend vendor decision
  (see research/ACCOUNTS.md, "Decisions for the team"). Stage 1 of that plan
  is done; Stage 2 starts once a vendor is chosen.

Resolved 2026-11-17, kept for the record:

- The roadmap now records Health, My Items and the example household
  (phases 3–5), which quick tasks had built without a roadmap entry.
- DATA-03 was decided before Phase 2 shipped: merge, newest `updatedAt` wins.
- Photo size in backups: photos are downscaled JPEG data URLs on upload
  (`lib/photo.ts`), so they go in the backup as they are.

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 260710-f7b | Overhaul the visual design of the Catssistant web app (design-experiment branch): retuned brand color tokens, softened background, swapped display font (Tapestry → Fraunces), unified shape/shadow language across all components and pages. Presentation-only. | 2026-07-10 | 3c995e3 | [260710-f7b-overhaul-the-visual-design-of-the-catssi](./quick/260710-f7b-overhaul-the-visual-design-of-the-catssi/) |
| 260710-gvo | Modern navbar (sliding active/hover indicator, shrink-on-scroll) and scroll/hover interaction polish (fade/slide reveal, parallax, site-wide hover-lift) using Framer Motion, on design-experiment branch. Presentation/interaction-only. | 2026-07-10 | 652211a | [260710-gvo-implement-modern-navbar-animated-active-](./quick/260710-gvo-implement-modern-navbar-animated-active-/) |
| 260717-gbs | New "My Items" feature (design-experiment branch): two-tier localStorage data model (CatalogProduct catalog + HouseholdItem usage records tagged by cat/status/dates), ItemForm add/edit modal, and a filterable/sortable /items table page (default current-only, Food/Litter/Medication grouped first) with a nav link. | 2026-07-17 | d590f92 | [260717-gbs-add-a-my-items-page-nav-accessible-for-t](./quick/260717-gbs-add-a-my-items-page-nav-accessible-for-t/) |
| 260821-h76 | Breed tooltip expands to the full paragraph after three seconds of hover; breed picker keeps its list open so consecutive breeds can be added without clicking away; schedule category emojis enlarged in both the calendar cells and the per-day list. | 2026-08-21 | 157572f | [260821-h76-breed-tooltip-hover-expand-breed-selecto](./quick/260821-h76-breed-tooltip-hover-expand-breed-selecto/) |
| 260823-v5n | Replaced the home page cat tree with Heidi's own drawing colour-filled by region (her linework untouched), with nav buttons on six numbered spots; and moved the site shell off max-w-5xl so the width follows the screen. | 2026-08-24 | c6ec467 | [260823-v5n-colored-cat-tree-svg-and-fluid-site-wid](./quick/260823-v5n-colored-cat-tree-svg-and-fluid-site-wid/) |
| 260824-28p | Health page: made the unused HealthRecord type real (localStorage + a fourth Redux slice), added a hand-drawn SVG weight-over-time chart with time-proportional spacing, a dated weight log form, and summary stats drawn from existing schedule and profile data. 15 new tests. | 2026-08-24 | 49ba0d3 | [260824-28p-health-page-weight-over-time](./quick/260824-28p-health-page-weight-over-time/) |
| 260927-juc | Home page design trial: cat tree outline recoloured to cocoa, paper grain, contact shadow, callout labels with hover glow, swaying toys, editorial hero beside a headline. Callouts are a stand-in until Heidi's drawn cats land. | 2026-09-30 | 6e819aa | [260927-juc-home-page-design-elevation](./quick/260927-juc-home-page-design-elevation/) |
| 261010-lx1 | Fixes from the full review: unreadable storage is backed up and never overwritten, quota errors surface, cat delete cascades, DST-proof month grid, local date keys, Next 16 searchParams, health page fixes, shared accessible Dialog, photo downscale (strips EXIF GPS), labels throughout, URL guards, Next 16.4.3, CSP/HSTS, accurate About page. | 2026-10-26 | 84f86c3 | [261010-lx1-fix-review-bugs-accessibility-security](./quick/261010-lx1-fix-review-bugs-accessibility-security/) |
| 261027-ij6 | Self-serve batch: CI, Back up & restore with a newest-wins merge (Phase 2), updatedAt on every record, Schedule list view (Phase 1), per-cat Health cards, delete-cat, My Cats search, editable product names, lazy photos, Dialog focus fix for Safari. | 2026-10-26 | c34e9d3 | [261027-ij6-self-serve-batch-ci-export-import-list-v](./quick/261027-ij6-self-serve-batch-ci-export-import-list-v/) |
| 261103-igi | Home tree cats: the drawn two-frame cats back on their perches (own rects, hover frame, in-front head/tail), recoloured by coat without moving a line; patterns from the matching portrait layers (Miso, Pickle, Biscuit, mirrored where drawn that way); sit-tail-curl region names fixed. | 2026-11-14 | 3f1f191 | [261103-igi-home-tree-drawn-cats-by-coat](./quick/261103-igi-home-tree-drawn-cats-by-coat/) |
| 261117-jar | Roadmap, requirements and project reconciled with what has shipped: Health, My Items and the example household recorded as phases 3–5 with retroactive requirements; v2 adds the shared catalog and care actuals; stale blockers resolved. | 2026-11-17 | (docs only, this commit) | [261117-jar-reconcile-roadmap-with-what-is-built](./quick/261117-jar-reconcile-roadmap-with-what-is-built/) |
| 261119-jn9 | Food chart fixes ahead of the shared catalog: a cat left off a food chart links to the fix (the food's label on My Items, or the feeding on Schedule); charts where no cat converts still show; My Items marks foods missing label facts. | 2026-11-20 | de1e9f7 | [261119-jn9-food-chart-fixes-ahead-of-the-shared-catalog](./quick/261119-jn9-food-chart-fixes-ahead-of-the-shared-catalog/) |
| 261125-jrx | Accounts and backend planned without choosing a vendor (`research/ACCOUNTS.md`): the storage seam, vendor-neutral changes, privacy rules, decisions for the team, three stages. | 2026-11-25 | (docs only, this commit) | [261125-jrx-plan-accounts-and-a-backend](./quick/261125-jrx-plan-accounts-and-a-backend/) |
| 261125-ki7 | Accounts Stage 1, vendor-neutral: storage made asynchronous behind lib/householdStore.ts (forms await, Save disables while saving); deletions kept as tombstones with no content, backup schema 2 merging deletes both ways; a household id stamped on save and never exported. | 2026-11-26 | 5b7d8bb | [261125-ki7-accounts-stage-1-groundwork](./quick/261125-ki7-accounts-stage-1-groundwork/) |

## Deferred Items

Items acknowledged and carried forward from previous milestone close:

| Category | Item | Status | Deferred At |
|----------|------|--------|-------------|
| *(none — this is the first milestone)* | | | |

## Session Continuity

Last session: 2026-11-26
Stopped at: Accounts Stage 1 done; next is the vendor decision, then Stage 2 (auth, the server store, first sign-in merge)
Resume file: None
