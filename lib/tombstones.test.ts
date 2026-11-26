import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { buryById, isTombstone, live, tombstoneFor } from '@/lib/tombstones'
import {
  deleteCat,
  deleteScheduleEvent,
  getCats,
  getScheduleEvents,
  readAllCollections,
  saveCat,
  saveScheduleEvent,
  StoredCollections,
} from '@/lib/storage'
import { getHouseholdItems, saveHouseholdItem } from '@/lib/itemStorage'
import { BackupFileError, buildBackup, describePlan, parseBackup, planMerge } from '@/lib/backup'
import { Cat } from '@/types/cat'
import { HouseholdItem } from '@/types/item'
import { ScheduleEvent } from '@/types/scheduleEvent'

const EARLY = '2026-01-01T00:00:00.000Z'
const MIDDLE = '2026-02-01T00:00:00.000Z'
const LATE = '2026-03-01T00:00:00.000Z'

const cat = (over: Partial<Cat> = {}): Cat =>
  ({
    id: 'c1',
    name: 'Mochi',
    breed: [],
    weightUnit: 'lbs',
    notes: 'Hates the vacuum',
    createdAt: EARLY,
    ...over,
  }) as Cat

const event = (over: Partial<ScheduleEvent> = {}): ScheduleEvent => ({
  id: 'e1',
  catIds: ['c1'],
  category: 'Feeding',
  title: 'Breakfast',
  date: '2026-01-01',
  times: ['08:00'],
  recurrence: 'daily',
  createdAt: EARLY,
  ...over,
})

const item = (over: Partial<HouseholdItem> = {}): HouseholdItem => ({
  id: 'i1',
  productId: 'p1',
  status: 'current',
  catIds: ['c1', 'c2'],
  createdAt: EARLY,
  ...over,
})

const empty = (): StoredCollections => ({
  cats: [],
  scheduleEvents: [],
  healthRecords: [],
  catalogProducts: [],
  householdItems: [],
})

function installLocalStorage() {
  const data = new Map<string, string>()
  const mock = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    clear: () => data.clear(),
    key: (i: number) => Array.from(data.keys())[i] ?? null,
    get length() {
      return data.size
    },
  }
  const g = globalThis as unknown as { localStorage: unknown; window: unknown }
  g.localStorage = mock
  g.window = { localStorage: mock }
}

describe('tombstones', () => {
  it('keep the id and times and nothing of the content', () => {
    const t = tombstoneFor(cat(), new Date(LATE))
    expect(t).toEqual({ id: 'c1', createdAt: EARLY, updatedAt: LATE, deletedAt: LATE })
    expect(isTombstone(t)).toBe(true)
    expect(isTombstone(cat())).toBe(false)
  })

  it('bury a live record in place, and leave the list alone when there is nothing to bury', () => {
    const list = [cat(), cat({ id: 'c2' })]
    const next = buryById(list, 'c1', new Date(LATE))
    expect(next.map(r => (isTombstone(r) ? 'grave' : r.id))).toEqual(['grave', 'c2'])
    expect(buryById(next, 'c1')).toBe(next)
    expect(buryById(list, 'nope')).toBe(list)
    expect(live(next).map(c => c.id)).toEqual(['c2'])
  })
})

describe('deleting leaves a tombstone in storage', () => {
  beforeEach(() => installLocalStorage())
  afterEach(() => {
    const g = globalThis as unknown as { localStorage?: unknown; window?: unknown }
    delete g.localStorage
    delete g.window
  })

  it('hides the deleted record from every read the app renders from', () => {
    saveScheduleEvent(event())
    deleteScheduleEvent('e1')
    expect(getScheduleEvents()).toEqual([])
    const stored = readAllCollections().scheduleEvents
    expect(stored).toHaveLength(1)
    expect(isTombstone(stored[0])).toBe(true)
  })

  it('deleting a cat buries it, its only-for-it events and its readings, and takes it off items', () => {
    saveCat(cat())
    saveCat(cat({ id: 'c2', name: 'Pickle', notes: 'Sleeps in the sink' }))
    saveScheduleEvent(event())
    saveScheduleEvent(event({ id: 'shared', catIds: ['c1', 'c2'] }))
    saveHouseholdItem(item())

    const result = deleteCat('c1')

    expect(getCats().map(c => c.id)).toEqual(['c2'])
    expect(getScheduleEvents().map(e => [e.id, e.catIds])).toEqual([['shared', ['c2']]])
    expect(getHouseholdItems()[0].catIds).toEqual(['c2'])
    expect(result.updatedItems.map(i => i.catIds)).toEqual([['c2']])
    // Nothing the owner typed about the deleted cat is left anywhere.
    expect(JSON.stringify(readAllCollections())).not.toContain('Hates the vacuum')
  })
})

describe('backups carry deletions', () => {
  it('removes a record the backup deleted after this device last changed it, and says so', () => {
    const device = { ...empty(), cats: [cat({ updatedAt: MIDDLE })] }
    const imported = { ...empty(), cats: [tombstoneFor(cat(), new Date(LATE))] }
    const plan = planMerge(device, imported)
    expect(live(plan.next.cats)).toEqual([])
    expect(plan.counts.cats.removed).toBe(1)
    expect(plan.hasChanges).toBe(true)
    expect(describePlan(plan)[0].lines[0]).toMatch(/deleted in the backup .* will be removed here/)
  })

  it('keeps a record that changed here after the backup deleted it', () => {
    const device = { ...empty(), cats: [cat({ updatedAt: LATE })] }
    const imported = { ...empty(), cats: [tombstoneFor(cat(), new Date(MIDDLE))] }
    const plan = planMerge(device, imported)
    expect(live(plan.next.cats)).toHaveLength(1)
    expect(plan.counts.cats).toMatchObject({ removed: 0, keptNewer: 1 })
  })

  it('does not bring back a cat deleted here since the backup was made', () => {
    const device = { ...empty(), cats: [tombstoneFor(cat(), new Date(LATE))] }
    const imported = { ...empty(), cats: [cat({ updatedAt: MIDDLE })] }
    const plan = planMerge(device, imported)
    expect(live(plan.next.cats)).toEqual([])
    expect(plan.counts.cats.keptDeleted).toBe(1)
    expect(plan.hasChanges).toBe(false)
  })

  it('brings one back when the backup changed it after it was deleted here', () => {
    const device = { ...empty(), cats: [tombstoneFor(cat(), new Date(MIDDLE))] }
    const imported = { ...empty(), cats: [cat({ updatedAt: LATE })] }
    const plan = planMerge(device, imported)
    expect(live(plan.next.cats)).toHaveLength(1)
    expect(plan.counts.cats.added).toBe(1)
  })

  it('round-trips tombstones through a file, rebuilt from their own fields only', () => {
    const grave = { ...tombstoneFor(cat(), new Date(LATE)), name: 'Smuggled', notes: 'hidden' }
    const file = JSON.stringify(buildBackup({ ...empty(), cats: [grave as never] }))
    const parsed = parseBackup(file)
    expect(parsed.cats).toEqual([{ id: 'c1', createdAt: EARLY, updatedAt: LATE, deletedAt: LATE }])
  })

  it('still reads a version 1 backup', () => {
    const v1 = JSON.stringify({ ...buildBackup({ ...empty(), cats: [cat()] }), schemaVersion: 1 })
    expect(live(parseBackup(v1).cats)).toHaveLength(1)
  })

  it('refuses a tombstone missing its times', () => {
    const broken = JSON.stringify({
      ...buildBackup(empty()),
      data: { ...empty(), cats: [{ id: 'c1', deletedAt: LATE }] },
    })
    expect(() => parseBackup(broken)).toThrow(BackupFileError)
  })
})
