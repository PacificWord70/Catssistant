import { Cat } from '@/types/cat'
import { HealthRecord } from '@/types/healthRecord'
import { CatalogProduct, HouseholdItem } from '@/types/item'
import { ScheduleEvent } from '@/types/scheduleEvent'
import {
  CatDeletion,
  deleteCat,
  deleteScheduleEvent,
  getCats,
  getScheduleEvents,
  readAllCollections,
  saveCat,
  saveScheduleEvent,
  StoredCollections,
  writeAllCollections,
} from '@/lib/storage'
import { deleteHealthRecord, getHealthRecords, saveHealthRecord } from '@/lib/healthStorage'
import {
  deleteCatalogProduct,
  deleteHouseholdItem,
  getCatalogProducts,
  getHouseholdItems,
  saveCatalogProduct,
  saveHouseholdItem,
} from '@/lib/itemStorage'

/**
 * Where a household's records are kept, as one asynchronous interface.
 *
 * Today the only place is this browser's localStorage, and the local store
 * below answers at once. A server never answers at once, and can fail after a
 * delay, so everything that saves already waits for the answer: the thunks in
 * `store/` await these calls and dispatch only what came back, and the forms
 * await the thunks. Adding accounts then means writing a second
 * implementation of this interface and choosing between the two — the slices,
 * pages and forms do not change, and no vendor's code reaches them.
 *
 * Failures keep their current meaning: a save that did not happen rejects with
 * StorageWriteError (lib/storageSafety.ts), whose message is written for the
 * owner. Reads never reject; unreadable data is set aside and read as empty.
 */
export interface Collection<T> {
  /** Every live record. */
  list(): Promise<T[]>
  /** Resolves with the record as stored — stamped — which is what to dispatch. */
  save(record: T): Promise<T>
  remove(id: string): Promise<void>
}

export interface HouseholdStore {
  cats: Omit<Collection<Cat>, 'remove'> & {
    /** Removes a cat and everything that only made sense with it; see `deleteCat`. */
    remove(id: string): Promise<CatDeletion>
  }
  scheduleEvents: Collection<ScheduleEvent>
  healthRecords: Collection<HealthRecord>
  catalogProducts: Collection<CatalogProduct>
  householdItems: Collection<HouseholdItem>
  /** Every collection at once, for backup. Rejects if any one is unreadable. */
  readAll(): Promise<StoredCollections>
  /** Writes the collections that changed since `readAll`; see `writeAllCollections`. */
  writeAll(next: StoredCollections, previous: StoredCollections): Promise<void>
}

/* Each method is async so that a synchronous throw from the localStorage code
   arrives as a rejection, exactly as a failed network call would. */
const localStore: HouseholdStore = {
  cats: {
    list: async () => getCats(),
    save: async cat => saveCat(cat),
    remove: async id => deleteCat(id),
  },
  scheduleEvents: {
    list: async () => getScheduleEvents(),
    save: async event => saveScheduleEvent(event),
    remove: async id => deleteScheduleEvent(id),
  },
  healthRecords: {
    list: async () => getHealthRecords(),
    save: async record => saveHealthRecord(record),
    remove: async id => deleteHealthRecord(id),
  },
  catalogProducts: {
    list: async () => getCatalogProducts(),
    save: async product => saveCatalogProduct(product),
    remove: async id => deleteCatalogProduct(id),
  },
  householdItems: {
    list: async () => getHouseholdItems(),
    save: async item => saveHouseholdItem(item),
    remove: async id => deleteHouseholdItem(id),
  },
  readAll: async () => readAllCollections(),
  writeAll: async (next, previous) => writeAllCollections(next, previous),
}

/** The store in use. Always this browser's for now; accounts will choose here. */
export function householdStore(): HouseholdStore {
  return localStore
}
