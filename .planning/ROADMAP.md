# Roadmap: Catssistant

## Overview

The first milestone set out to close two gaps in the Cat Owner View: a list
view of care events beside the calendar, and a way to get data out of the app
and back in. Both are delivered. Along the way, quick tasks also built three
feature areas the original plan never mentioned — Health, My Items, and the
example household with its drawn cats — so this roadmap now records the app
as it exists, phase by phase, and then lists what comes next.

Every phase below was delivered through quick tasks rather than planned phase
work. They are numbered in the order they were recorded, not the order they
were built.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Care Event List View** - Owner can view, filter, and sort care events in a list, alongside the existing calendar
- [x] **Phase 2: Data Export & Import** - Owner can back up all app data to a JSON file and restore it safely
- [x] **Phase 3: Health Tracking** - Owner can record dated weights and chart health and care data per cat *(built out of order, Aug–Oct)*
- [x] **Phase 4: My Items & Food Label Facts** - Owner can track household items, and foods carry the label facts the food charts convert with *(recorded retroactively)*
- [x] **Phase 5: Example Household & Drawn Cats** - A first visit shows a worked example, every page explains itself, and every cat without a photo gets a drawn portrait *(recorded retroactively)*

## Phase Details

### Phase 1: Care Event List View
**Goal**: Owner can scan care events as a filterable, sortable list — the same event data as the calendar, viewed a different way — defaulting to what's current/upcoming so the most relevant events surface first.
**Mode:** mvp
**Depends on**: Nothing (first phase; builds on the existing calendar/event system, no new data model)
**Requirements**: CARE-03, CARE-04
**Success Criteria** (what must be TRUE):
  1. Owner can switch to a list view of care events from the same Schedule area as the calendar view.
  2. When first opened, the list view defaults to current/upcoming events rather than showing full history.
  3. Owner can filter the list by any event attribute (e.g., cat, category, date range) to see any subset of events.
  4. Owner can sort the list by any event attribute (e.g., date, category, cat).
  5. Calendar and list views always agree on which events exist and how recurring events expand — switching views never shows a different set of events for the same data.
**Status**: Delivered 2026-10-26 in quick task 261027-ij6 (`components/ScheduleList.tsx`, `lib/scheduleList.ts`).

### Phase 2: Data Export & Import
**Goal**: Owner can get all their data out of the app as a portable backup, and reliably restore it — closing the current zero-export-path gap without ever silently losing or duplicating data.
**Mode:** mvp
**Depends on**: Nothing (independent of Phase 1; sequenced second by convention, not by technical dependency)
**Requirements**: DATA-01, DATA-02, DATA-03, DATA-04
**Success Criteria** (what must be TRUE):
  1. Owner can export all app data (cats + schedule events) as a single JSON file from within the app.
  2. The exported file carries an explicit schema version, so a future version of the app can tell what format it's reading.
  3. Owner can import a previously exported JSON file to restore cats and schedule events.
  4. When an imported record conflicts with existing data, the app applies one documented, predictable rule (merge/overwrite/reject) — it never silently deletes or duplicates existing cats or events.
  5. Owner can export, then later import that same file (e.g., after clearing browser data or moving devices), and end up with the same cats and events they started with.
**Status**: Delivered 2026-10-26 in quick task 261027-ij6 (`app/backup/`, `lib/backup.ts`, schema version 1).
**Decision (DATA-03)**: import merges, newest wins. Records match by id and the
one with the later `updatedAt ?? createdAt` is kept, so nothing is deleted and
nothing is duplicated. Every save function stamps `updatedAt` for this.
**Coverage**: all five collections — cats, schedule events, health readings,
household items and catalog products (DATA-04). New collections must be added
to `lib/backup.ts` or backups silently drop them.

### Phase 3: Health Tracking
**Goal**: Owner can record dated health measurements and see them, and the care
data already in the app, charted over time per cat.
**Requirements**: HEALTH-01, HEALTH-02, HEALTH-03
**What shipped**:
  1. 2026-08-24 (quick task 260824-28p): `HealthRecord` made real — localStorage
     layer, a fourth Redux slice, a form to log and correct dated weights; a
     metric-agnostic chart with several cats on shared axes, an interactive key
     and a readout for every cat sharing a date; filters for cats and metrics,
     with matching filters on Schedule.
  2. 2026-10-26/27: a stat card per selected cat, side by side when comparing;
     a year of readings by default with a range picker; a separate kitten
     weight chart; vet visits, diet and medication changes, activity changes and
     life events marked as nodes on each cat's own line; reading notes on hover.
  3. 2026-10-30: food charted in grams (default), cups and calories a day from
     the product's label facts (`lib/foodConversion.ts`). A serving that cannot
     be converted leaves that cat off the chart, named; a can never becomes
     cups. Charts sit two across from the xl breakpoint, every metric with data
     on by default.
**Known gaps**:
  - `ScheduleEvent` has no completion field, so every non-weight metric is
    *planned*, never actual. "How much did they eat" cannot be answered until a
    record of what happened exists (CARE-06, next).
  - No per-cat targets on any chart, deliberately: the app records and shows,
    and leaves what a cat should weigh or eat to the vet.

### Phase 4: My Items & Food Label Facts
**Goal**: Owner can keep track of the things the household uses — food,
litter, medication, toys — and which cats use them, and a food carries the
label facts needed to chart servings in grams, cups and calories.
**Requirements**: ITEMS-01, ITEMS-02
**What shipped**:
  1. 2026-07-17 (quick task 260717-gbs): two-tier data model — a
     `CatalogProduct` catalog plus `HouseholdItem` usage records tagged by cat,
     status and dates; an add/edit modal; a filterable, sortable `/items` table
     that defaults to current items with Food, Litter and Medication first.
  2. 2026-10-26: product names editable after creation.
  3. 2026-10-30: label facts on a food product (net weight per can, grams per
     cup, calories and their basis), normalised wherever they enter — form,
     read, import (`lib/foodFacts.ts`). A feeding on Schedule can name the
     product served. Products record `source` and `review` for when
     owner-added entries need checking before joining a shared catalog.
**Known gaps**:
  - The catalog is per household. The real source of label facts is a shared
    product catalog, which needs a backend (CATALOG-01, next).
  - ~~No link from "not on this chart" to the fix~~ — closed 2026-11-20: the
    chart links to the food's label or the feeding, and My Items marks foods
    missing label facts.

### Phase 5: Example Household & Drawn Cats
**Goal**: A first-time visitor sees what the app does with real-looking data
before entering anything, every main page explains itself, and every cat
without a photo is drawn from its own details.
**Requirements**: ONBOARD-01, ONBOARD-02, PICTURE-01
**What shipped**:
  1. 2026-10-27: an example household of six cats (Biscuit, Noodle, Miso,
     Pepper, Mochi, Pickle) held in memory only, view only, with health
     stories worth charting; ended by the first real cat. A sticky banner
     marks it, and any page can preview it.
  2. 2026-10-27/28: a "?" help button by the heading of My Cats, Schedule,
     Health, My Items and Back up & restore.
  3. 2026-10-28/30: drawn portraits — pose from age and energy, colours from
     coat colour and pattern, painted from the drawn layers in
     `public/images/portraits/` without redrawing a line.
  4. 2026-11-14 (quick task 261103-igi): the home page cat tree shows the six
     example cats as their own two-frame drawings on their perches, coloured by
     coat to match My Cats.
**Known gaps**:
  - The `stretch-up` portrait pose is drawn but unused.

## Also delivered (not phased)

Cross-cutting work that does not belong to one feature area:

- 2026-07-10: visual overhaul — retuned brand tokens, Fraunces display font,
  unified shape and shadow language; animated nav and scroll motion.
- 2026-08-19: Redux Toolkit store; localStorage stays the persistence layer.
- 2026-10-10 → 10-26 (quick task 261010-lx1): fixes from a full review —
  unreadable storage backed up and never overwritten, quota errors surfaced,
  cascade on cat delete, DST-proof month grid, local date keys, shared
  accessible Dialog, photo downscale that strips EXIF GPS, URL guards, CSP and
  HSTS.
- 2026-10-26: CI runs lint, typecheck, tests and build on every push to main.

## Next

Candidates for the next milestone, in the order they unblock each other.
None is planned yet; each needs a phase plan before work starts.

1. **Accounts and a backend** (SYNC-01) — sign-in and server storage for the
   data that today lives in one browser. Planned in
   `.planning/research/ACCOUNTS.md` (2026-11-25): the storage seam, the
   privacy rules any vendor must meet, the decisions for the team, and three
   stages. Stage 1 (async storage behind an adapter, tombstone deletes, a
   household id on every record) is done (2026-11-26, quick task
   261125-ki7). Stage 2 waits on the vendor decision.
2. **Shared product catalog** (CATALOG-01, CATALOG-02) — one catalog of foods
   and their label facts for every household, with owner-added products
   reviewed before they join. Depends on 1.
3. **Record what actually happened** (CARE-06) — mark a care event done, with
   the amount given, so Health can chart actuals rather than plans. Does not
   depend on 1 or 2.

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Care Event List View | n/a | Delivered as quick task 261027-ij6 | 2026-10-26 |
| 2. Data Export & Import | n/a | Delivered as quick task 261027-ij6 | 2026-10-26 |
| 3. Health Tracking | n/a | Delivered through quick tasks | 2026-10-30 |
| 4. My Items & Food Label Facts | n/a | Delivered through quick tasks | 2026-10-30 |
| 5. Example Household & Drawn Cats | n/a | Delivered through quick tasks | 2026-11-14 |

---
*Last updated: 2026-11-17 — reconciled with what has shipped*
