import { HealthRecord } from '@/types/healthRecord'
import { readList, readListForWrite, upsertById, writeList } from '@/lib/storageSafety'
import { forSave } from '@/lib/household'
import { buryById, live, Stored } from '@/lib/tombstones'

/** Exported for `deleteCat` in lib/storage.ts, which clears a cat's readings along with it. */
export const HEALTH_KEY = 'catssistant_health_records'

/**
 * Dated health measurements, one row per reading.
 *
 * Separate from `lib/storage.ts` for the same reason `itemStorage.ts` is: these
 * grow per reading rather than per cat, so a cat with three years of weekly
 * weights would otherwise bloat every read of the cat list.
 */
export function getHealthRecords(): HealthRecord[] {
  return live(readList<Stored<HealthRecord>>(HEALTH_KEY))
}

export function getHealthRecordsForCat(catId: string): HealthRecord[] {
  return getHealthRecords().filter(r => r.catId === catId)
}

/** Returns the record as stored, with `updatedAt` stamped — dispatch that one. */
export function saveHealthRecord(record: HealthRecord): HealthRecord {
  const saved = forSave(record)
  writeList(HEALTH_KEY, upsertById(readListForWrite<Stored<HealthRecord>>(HEALTH_KEY), saved))
  return saved
}

export function deleteHealthRecord(id: string): void {
  const records = readListForWrite<Stored<HealthRecord>>(HEALTH_KEY)
  const next = buryById(records, id)
  if (next !== records) writeList(HEALTH_KEY, next)
}
