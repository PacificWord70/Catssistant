---
quick_id: 261125-ki7
status: complete
date: 2026-11-26
---

# Summary

- `lib/householdStore.ts`: one async interface per collection plus
  `readAll` / `writeAll` for backup; the local store wraps the existing
  functions, so a synchronous throw arrives as a rejection. Every thunk is
  async; the six pages and four forms that save wait for it. Save, Delete and
  Restore buttons disable and read "Saving…" / "Deleting…" / "Restoring…"
  while a save is in progress.
- `lib/tombstones.ts`: `tombstoneFor`, `buryById`, `live`. Every delete
  leaves `{ id, createdAt, updatedAt, deletedAt }` and drops the content.
  `deleteCat` buries the cat, its only-for-it events and its readings, and
  takes it off household items (it used to leave the id there).
- `lib/backup.ts`: schema 2; tombstones read from a file are rebuilt from
  their four fields only. Merge: deleted here more recently stays deleted;
  deleted in the file more recently is removed, listed in the summary first,
  and the page's "Nothing will be deleted." becomes conditional.
- `lib/household.ts`: `localHouseholdId` (random UUID, made on first save),
  `forSave` (time + household), `withoutHousehold`. Backups strip it both
  ways; `canonical` ignores it so a backup matches its own records.
- Checked in the browser with a test household (since cleared): a forced
  "storage full" keeps the form open with its message; saves, deletes and the
  cat cascade work; a deleted cat leaves only its id and times; the first save
  creates the household id and stamps the record. 612 tests pass.
