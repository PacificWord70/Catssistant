/**
 * What is left of a record once it has been deleted: its id and its times,
 * and nothing else.
 *
 * Deleting used to remove a record outright. That is fine for one browser,
 * but any merge — a backup import today, sync between devices once accounts
 * exist — then cannot tell "deleted here" from "never seen here", and a
 * record deleted on one copy comes straight back from the other. A tombstone
 * keeps the fact of the deletion and when it happened, so the newer of "this
 * was edited" and "this was deleted" wins, the same rule every merge already
 * uses for edits.
 *
 * The record's content goes. A deleted cat's name, notes and photo are not
 * kept anywhere, and neither is anything else a tombstone replaced; only the
 * id, which is random and says nothing, survives to mark the deletion.
 *
 * Tombstones live in the same lists as the records they replace. Every read
 * the app renders from filters them out (`live`), so nothing on screen ever
 * sees one; reads for backup keep them, so a backup carries deletions too.
 */
export interface Tombstone {
  id: string
  createdAt: string
  /** When it was deleted; the time a merge compares, as for any record. */
  updatedAt: string
  deletedAt: string
}

/** What a stored list holds: live records and the tombstones of deleted ones. */
export type Stored<T> = T | Tombstone

export function isTombstone(record: unknown): record is Tombstone {
  return (
    typeof record === 'object' &&
    record !== null &&
    typeof (record as { deletedAt?: unknown }).deletedAt === 'string'
  )
}

/** The live records of a stored list. */
export function live<T>(list: Stored<T>[]): T[] {
  return list.filter((r): r is T => !isTombstone(r))
}

/** A tombstone for `record`, deleted at `now`. Only the id and creation time are carried over. */
export function tombstoneFor(
  record: { id: string; createdAt?: unknown },
  now: Date = new Date(),
): Tombstone {
  const at = now.toISOString()
  return {
    id: record.id,
    createdAt: typeof record.createdAt === 'string' ? record.createdAt : at,
    updatedAt: at,
    deletedAt: at,
  }
}

/**
 * Replaces the live record with this id by its tombstone. Returns the same
 * list when there is nothing to delete — no such id, or already deleted — so
 * a caller can skip writing it.
 */
export function buryById<T extends { id: string }>(
  list: Stored<T>[],
  id: string,
  now: Date = new Date(),
): Stored<T>[] {
  const index = list.findIndex(r => r.id === id && !isTombstone(r))
  if (index < 0) return list
  const next = [...list]
  next[index] = tombstoneFor(list[index], now)
  return next
}
