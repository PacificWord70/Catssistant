# Requirements: Catssistant

**Defined:** 2026-07-04
**Core Value:** Reliable daily care tracking plus a trustworthy central record for each cat

## v1 Requirements

Requirements for the first milestone. Each maps to a roadmap phase. Those
marked *retroactive* were written on 2026-11-17 to describe work that shipped
through quick tasks without a requirement of its own.

### Care Event Tracking

- [x] **CARE-01**: Owner can log care events (feeding, medication, care routine incl. litter, vet, grooming, play) — existing
- [x] **CARE-02**: Owner can view care events in a calendar view — existing
- [x] **CARE-03**: Owner can view care events in a list view, defaulting to current/upcoming events
- [x] **CARE-04**: Owner can filter/sort the list view by any event attribute (category, cat, date range, etc.) to see any subset of events
- [x] **CARE-05**: Monthly-recurring events fall back to the last valid day of a short month instead of drifting permanently, with a UI note explaining the adjustment — fixed 2026-07-04

### Data Portability

- [x] **DATA-01**: Owner can export all app data (cats, schedule events) as a JSON file with an explicit schema version
- [x] **DATA-02**: Owner can import a previously exported JSON file to restore their data
- [x] **DATA-03**: Import behavior (merge vs. overwrite vs. reject conflicts) is an explicit, approved design decision before implementation — never silently destroys or duplicates existing data. *Decided: merge, newest `updatedAt` wins.*
- [x] **DATA-04**: The backup covers every collection the app stores — health readings, household items and catalog products as well as cats and events — *retroactive*

### Health

- [x] **HEALTH-01**: Owner can log, correct and delete dated weight readings per cat — *retroactive*
- [x] **HEALTH-02**: Owner can chart weight and care data over time for one cat or several on shared axes, with vet visits, diet and medication changes and life events marked — *retroactive*
- [x] **HEALTH-03**: Owner can chart food in grams, cups or calories a day, converted from the product's label facts; a serving that cannot be converted is never guessed — *retroactive*

### Household Items

- [x] **ITEMS-01**: Owner can track household items (food, litter, medication, toys and more) with which cats use them, their status and dates — *retroactive*
- [x] **ITEMS-02**: A food product carries label facts (net weight per can, grams per cup, calories and basis), and a feeding can name the product served — *retroactive*

### First Visit & Pictures

- [x] **ONBOARD-01**: Before any cat is added, the app shows a view-only example household, ended by the first real cat — *retroactive*
- [x] **ONBOARD-02**: Each main page has a help button explaining how it works — *retroactive*
- [x] **PICTURE-01**: A cat without a photo is shown as a drawn portrait coloured from its own coat colour and pattern — *retroactive*

## v2 Requirements

Deferred to a future milestone. Tracked but not yet planned.

### Accounts & Sync

- **SYNC-01**: Optional account creation with cross-platform (web/iOS/Android) data sync — vendor undecided (Firebase, AWS, or an open-source option such as Supabase or PocketBase), to be decided by the team. Plan: `.planning/research/ACCOUNTS.md`
- **SYNC-02**: Apple-native local/no-account path via SwiftData + CloudKit

### Product Catalog

- **CATALOG-01**: Foods and their label facts come from one shared catalog rather than each household entering its own — needs SYNC-01's backend
- **CATALOG-02**: Products an owner adds are reviewed before joining the shared catalog (the `source` and `review` fields already recorded on products)

### Care Tracking

- **CARE-06**: Owner can mark a care event as done, with what was actually given, so Health charts what happened rather than what was planned

### Sitter & Vet Handoff

- **HANDOFF-01**: Owner can generate a shareable output (PDF/link) summarizing a cat's profile, schedule, and feeding inventory for a sitter
- **HANDOFF-02**: Owner can generate a consolidated vet-info output (contact, visit history, upcoming appointments)

### Shopping

- **SHOP-01**: Build out the Shopping feature beyond its current placeholder

## Out of Scope

Explicitly excluded for now. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Cat Sitter View / Vet View as dedicated app pages | Reframed as future PDF/shareable outputs generated from Owner View data, not separate UI — see HANDOFF-01/02 |
| Native iOS / Android apps | Web app is the blueprint first; mobile comes later |
| Comprehensive test-suite / broad hardening pass | Logic is tested beside the code (31 Vitest files); components have no DOM test tooling. Revisit with the backend work |
| Reminders / notifications | No longer blocked (recurrence logic is correct) but not scoped |
| Health targets (what a cat should weigh or eat) | The app records and shows; targets are the vet's call |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| CARE-01 | — | Complete (existing) |
| CARE-02 | — | Complete (existing) |
| CARE-03 | Phase 1 | Complete |
| CARE-04 | Phase 1 | Complete |
| CARE-05 | — | Complete (fixed 2026-07-04) |
| DATA-01 | Phase 2 | Complete |
| DATA-02 | Phase 2 | Complete |
| DATA-03 | Phase 2 | Complete |
| DATA-04 | Phase 2 | Complete |
| HEALTH-01 | Phase 3 | Complete |
| HEALTH-02 | Phase 3 | Complete |
| HEALTH-03 | Phase 3 | Complete |
| ITEMS-01 | Phase 4 | Complete |
| ITEMS-02 | Phase 4 | Complete |
| ONBOARD-01 | Phase 5 | Complete |
| ONBOARD-02 | Phase 5 | Complete |
| PICTURE-01 | Phase 5 | Complete |

**Coverage:**
- v1 requirements: 17 total, all complete
- Mapped to phases: 14/14 that belong to a phase ✓

---
*Requirements defined: 2026-07-04*
*Last updated: 2026-11-17 — retroactive requirements for Health, My Items and the example household; v2 adds the catalog and care actuals*
