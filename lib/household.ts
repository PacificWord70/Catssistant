import { stamped, writeValue } from '@/lib/storageSafety'

/**
 * Which household a record belongs to.
 *
 * Every record is stamped with a `householdId` when it is saved, so that once
 * accounts exist each row on a server can say whose it is, and a household
 * can later have more than one member without migrating every record. In
 * this browser there is only ever one household, and a record without the
 * field — anything saved before it existed, or brought in by an import —
 * belongs to it.
 *
 * The id is a grouping label and nothing more, and these rules keep it that
 * way:
 *
 * - It is random (`crypto.randomUUID`), made on the first save, and derived
 *   from nothing about the owner, the device, the place or the time.
 * - It is never a credential. Knowing it must never grant access to anything;
 *   once there is a server, access is checked against who is signed in and
 *   whether they are a member, never against knowing the id.
 * - It never goes in a URL, where it would end up in history and logs.
 * - It is left out of backups, and stripped from any file being imported
 *   (lib/backup.ts), so a backup shared with a vet or a sitter carries no
 *   household identifier.
 * - It is only ever stored beside the records it groups, and sent nowhere.
 */

const HOUSEHOLD_KEY = 'catssistant_household'

interface StoredHousehold {
  id: string
  createdAt: string
}

function readHousehold(): StoredHousehold | undefined {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(HOUSEHOLD_KEY) ?? 'null')
    if (
      typeof value === 'object' &&
      value !== null &&
      typeof (value as StoredHousehold).id === 'string'
    ) {
      return value as StoredHousehold
    }
  } catch {
    // Unreadable. The id holds nothing the owner entered, so a new one is fine.
  }
  return undefined
}

/**
 * This browser's household id, made and kept on first use. Throws
 * StorageWriteError when it cannot be kept — the save that asked for it is
 * then refused like any other write that did not happen.
 */
export function localHouseholdId(): string {
  const existing = readHousehold()
  if (existing) return existing.id
  const created: StoredHousehold = { id: crypto.randomUUID(), createdAt: new Date().toISOString() }
  writeValue(HOUSEHOLD_KEY, created)
  return created.id
}

/**
 * A record as it is about to be saved: stamped with the time (see `stamped`)
 * and with its household — the one it already has, or this browser's.
 */
export function forSave<T extends { householdId?: string }>(
  record: T,
  now: Date = new Date(),
): T & { updatedAt: string; householdId: string } {
  return { ...stamped(record, now), householdId: record.householdId ?? localHouseholdId() }
}

/** A copy without its household id, for anything that leaves this browser. */
export function withoutHousehold<T extends object>(record: T): Omit<T, 'householdId'> {
  if (!('householdId' in record)) return record
  const copy = { ...record } as T & { householdId?: unknown }
  delete copy.householdId
  return copy
}
