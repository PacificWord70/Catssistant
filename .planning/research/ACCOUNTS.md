# Accounts and a backend: plan

**Written:** 2026-11-25
**Covers:** SYNC-01 (accounts and server storage), and what CATALOG-01/02 (the
shared product catalog) need from it
**Status:** Plan only. The backend vendor is a team decision and is not made
here; everything in Stage 1 is the same whichever vendor is chosen.

---

## Why now

Everything an owner enters lives in one browser's localStorage. Clearing site
data, switching browser or phone, or a second person in the household all
lose it or split it. Back up & restore is the only way out today. Accounts
with server storage fix that, and the food charts need a shared product
catalog that only a server can hold.

## What exists today (the seam)

- **Five collections**, each a JSON list in localStorage: `cats`,
  `scheduleEvents`, `healthRecords` (`lib/storage.ts`, `lib/healthStorage.ts`),
  `catalogProducts` and `householdItems` (`lib/itemStorage.ts`). Reads and
  writes go through `lib/storageSafety.ts`.
- **Only the Redux thunks call storage** (`store/*Slice.ts`), plus Back up &
  restore (`lib/backup.ts`, `app/backup/`). No component touches storage. That
  is the seam a backend plugs into.
- **Every record has `id`, `createdAt` and `updatedAt`**, stamped by the save
  functions. Back up & restore already merges two copies of the data by id,
  newest `updatedAt ?? createdAt` wins (`planMerge`). Sync needs the same rule.
- **Saves are synchronous.** A thunk calls storage and returns; forms wrap
  `dispatch(...)` in `try` and show a `StorageWriteError` inline.
- **Deletes are hard deletes**, and deleting a cat cascades: its events lose
  the cat (or go, if it was the only one) and its health readings go
  (`deleteCat`). Household items keep the deleted cat's id in `catIds`.
- **Photos are JPEG data URLs inside the cat record**, downscaled to 512px and
  at most 350 KB on upload (`lib/photo.ts`), EXIF stripped.
- **The example household** lives in memory only and never touches storage.
- **Location** is city, region and country typed or looked up on request;
  coordinates are never stored.

## What has to change, whatever the vendor

1. **Storage becomes asynchronous.** Every server call is. Thunks await,
   forms await the dispatch and catch the same `StorageWriteError`. With the
   local adapter underneath, behaviour does not change.
2. **Storage gets an adapter interface.** One interface per collection —
   list, get, save, delete — with a local adapter (today's code) and later a
   remote one. Slices depend on the interface, never on a vendor SDK. This is
   the shape `.planning/research/ARCHITECTURE.md` already recommended.
3. **Deletes become tombstones.** Newest-wins sync cannot tell "deleted on
   the phone" from "not on the phone yet", so a delete must be a record:
   the id and its times with `deletedAt` set, the content dropped, filtered
   out of every read. Without it, a cat deleted on one device comes back from
   the other. Backups carry tombstones too, which is backup schema version 2.
4. **The server stamps time.** Two devices' clocks disagree; `updatedAt`
   from the server is the one sync compares. The client keeps stamping
   locally for the offline and local cases.
5. **Every record belongs to a household.** A `householdId` on each record,
   and a membership list on the household, even if version one has one member.
   Adding it later means migrating every row; adding it now costs a field.
6. **Products split in two.** Shared catalog products (read by everyone,
   written by reviewers) and a household's own products (`source: 'owner'`,
   `review: 'unverified'`, already recorded). A household item points at
   either. An owner product must pass `labelFactsGaps` before it can be
   offered for review (CATALOG-02).
7. **Photos move out of the record** into object storage, with the record
   holding a reference. Data URLs keep working until then; the cap keeps a
   cat row small enough that this can wait for Stage 2.

## Privacy rules any backend must meet

Taken from the product's non-negotiables. A vendor that cannot meet one of
these is out, however good it is otherwise.

- **No analytics, tracking or advertising SDKs**, including ones a vendor
  bundles by default. Crash reporting only if it can be configured to carry no
  user content and no identifiers beyond what the error needs.
- **Only what the owner typed is stored.** No device data, no IP-derived
  location, no behavioural events. Server logs kept short and free of record
  content.
- **Minimal account data:** an email address (or passkey) and nothing else
  required.
- **Each household's data is readable only by its members**, enforced on the
  server (row-level rules), not by the client filtering.
- **Encrypted in transit and at rest.**
- **Owners can export everything** (the existing backup format) **and delete
  their account**, which deletes their data, photos included, for real.
- **Accounts stay optional** (SYNC-01): no account means today's local mode,
  fully working.
- **Copy makes no claims about where data lives** (existing convention).

## Decisions for the team

These block Stage 2. Each has a recommendation; none is decided.

| Decision | Options | Recommendation |
|---|---|---|
| Vendor | Firebase, Supabase, PocketBase, AWS Amplify, Appwrite (compared in `research/STACK.md`, July — prices and free tiers need re-checking) | Choose against the privacy rules above first, then lock-in: the data is relational (cats ↔ events ↔ items ↔ products), which favours a relational store (Supabase's Postgres, PocketBase's SQLite) over a document store |
| Offline | Online-only with a local cache; or offline-first with queued writes | Cache reads locally, require a connection to write, at first. Offline writes need a conflict queue; add it once sync is proven |
| Sign-in | Email magic link, passkeys, email + password, Apple/Google | Magic link plus passkeys. No social sign-in at first: it shares sign-in activity with a third party |
| Household sharing in version one | One member, or invite others | Model it now (point 5), ship one member; invites follow |
| First sign-in with data in this browser | Upload it, ask, or ignore | Ask, then merge with the existing newest-wins rule (`planMerge`), showing the same summary Back up & restore shows |
| Hosting region | Per vendor | Where the owners are; name it in the privacy notice |
| Cost ceiling | — | Agree a monthly ceiling before choosing; free tiers change |

## Stages

**Stage 1 — vendor-neutral groundwork (done 2026-11-26)**

1. Async storage behind an adapter interface; local adapter only. Thunks and
   forms await. No visible change. — `lib/householdStore.ts`; Save buttons
   disable while a save is in progress.
2. Tombstones: `deletedAt` on every collection, filtered on read, carried by
   backup schema v2 (v1 files still import). Cat deletion cascades as
   tombstones; household items drop the deleted cat's id too. —
   `lib/tombstones.ts`. A tombstone keeps only the id and its times. An import
   now keeps a record deleted here more recently than the backup's copy, and
   removes one the backup deleted more recently, saying so first.
3. `householdId` on every record, defaulting to the one local household. —
   `lib/household.ts`: random, made on first save, stamped by every save, left
   out of backups and stripped from imports, ignored when comparing records.
4. Tests for each, beside the code as now. — 612 tests.

**Stage 2 — after the vendor decision**

5. Auth: sign in, sign out, account deletion; the local mode untouched.
6. Remote adapter for the five collections, with server-stamped `updatedAt`
   and household rules enforced on the server.
7. First sign-in: offer to bring this browser's data in, merged newest-wins.
8. Photos to object storage, referenced from the cat record.
9. Sync between devices: pull changes since the last pull, push local
   writes, newest wins.

**Stage 3 — the shared catalog (CATALOG-01/02)**

10. Shared products, read for all households.
11. Owner products offered for review once they pass `labelFactsGaps`;
    reviewed products join the shared catalog, and households using the owner
    copy are pointed at the shared one.

## Risks

- **Async everywhere is the largest change** in Stage 1: every form's save
  path. It is mechanical but wide, so it goes first and alone.
- **Tombstones change the backup format.** Old files must still import; new
  files carry deletes, so a restore can now remove records. Back up & restore
  must say so before it does.
- **Sync conflicts lose edits** under newest-wins when two people edit the
  same record at once. Acceptable for one owner on two devices; revisit
  before household sharing.
