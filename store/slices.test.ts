import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import catsReducer, {
  catDeleted,
  catSaved,
  catSelected,
  catsLoaded,
  loadCats,
  persistCat,
  removeCat,
} from '@/store/catsSlice'
import scheduleReducer, {
  loadScheduleEvents,
  persistScheduleEvent,
  removeScheduleEvent,
  scheduleEventDeleted,
  scheduleEventSaved,
} from '@/store/scheduleSlice'
import itemsReducer, {
  catalogProductSaved,
  householdItemDeleted,
  householdItemSaved,
  loadItems,
  persistHouseholdItem,
  removeHouseholdItem,
} from '@/store/itemsSlice'
import healthReducer, {
  healthRecordDeleted,
  healthRecordSaved,
  loadHealthRecords,
  persistHealthRecord,
  removeHealthRecord,
} from '@/store/healthSlice'
import exampleReducer from '@/store/exampleSlice'
import { getCats, getScheduleEvents } from '@/lib/storage'
import { getCatalogProducts, getHouseholdItems } from '@/lib/itemStorage'
import { getHealthRecords } from '@/lib/healthStorage'
import { StorageWriteError } from '@/lib/storageSafety'
import { Cat } from '@/types/cat'
import { ScheduleEvent } from '@/types/scheduleEvent'
import { CatalogProduct, HouseholdItem } from '@/types/item'
import { HealthRecord } from '@/types/healthRecord'

/**
 * A fresh store per test, built from the real reducers. Importing the app's
 * singleton from store/index.ts would carry state from one test into the next.
 */
const makeStore = () =>
  configureStore({
    reducer: {
      cats: catsReducer,
      schedule: scheduleReducer,
      items: itemsReducer,
      health: healthReducer,
      example: exampleReducer,
    },
  })

/** The thunks write through lib/ storage, which needs `window` to exist as well. */
beforeEach(() => {
  const store = new Map<string, string>()
  const mock = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  }
  vi.stubGlobal('localStorage', mock)
  vi.stubGlobal('window', { localStorage: mock })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const cat = (over: Partial<Cat> = {}): Cat =>
  ({ id: 'c1', name: 'Mochi', breed: [], weightUnit: 'lbs', createdAt: '2026-01-01T00:00:00.000Z', ...over }) as Cat
const event = (over: Partial<ScheduleEvent> = {}): ScheduleEvent => ({
  id: 'e1',
  catIds: ['c1'],
  category: 'Feeding',
  title: 'Breakfast',
  date: '2026-06-01',
  times: [],
  recurrence: 'none',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over,
})
const product = (over: Partial<CatalogProduct> = {}): CatalogProduct => ({
  id: 'p1',
  name: 'Kibble',
  category: 'Food',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over,
})
const item = (over: Partial<HouseholdItem> = {}): HouseholdItem => ({
  id: 'i1',
  productId: 'p1',
  status: 'current',
  catIds: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  ...over,
})
const record = (over: Partial<HealthRecord> = {}): HealthRecord => ({
  id: 'r1',
  catId: 'c1',
  date: '2026-06-01',
  weightLbs: 10,
  createdAt: '2026-06-01T00:00:00.000Z',
  ...over,
})

describe('cats reducer', () => {
  it('starts empty and not yet loaded', async () => {
    expect(catsReducer(undefined, { type: '@@init' })).toEqual({ items: [], selectedCatId: null, loaded: false })
  })

  it('marks itself loaded even when there are no cats', async () => {
    // Otherwise a user with no cats would see a loading state forever.
    expect(catsReducer(undefined, catsLoaded([])).loaded).toBe(true)
  })

  it('appends a new cat and replaces an existing one in place', async () => {
    let s = catsReducer(undefined, catsLoaded([cat({ id: 'a' }), cat({ id: 'b' })]))
    s = catsReducer(s, catSaved(cat({ id: 'a', name: 'Renamed' })))
    s = catsReducer(s, catSaved(cat({ id: 'c' })))
    expect(s.items.map(c => [c.id, c.name])).toEqual([
      ['a', 'Renamed'],
      ['b', 'Mochi'],
      ['c', 'Mochi'],
    ])
  })

  it('does not mutate the previous state', async () => {
    const before = catsReducer(undefined, catsLoaded([cat({ id: 'a' })]))
    const snapshot = JSON.parse(JSON.stringify(before))
    catsReducer(before, catSaved(cat({ id: 'a', name: 'Changed' })))
    expect(before).toEqual(snapshot)
  })

  it('clears the selection when the selected cat is deleted', async () => {
    let s = catsReducer(undefined, catsLoaded([cat({ id: 'a' }), cat({ id: 'b' })]))
    s = catsReducer(s, catSelected('a'))
    s = catsReducer(s, catDeleted('a'))
    expect(s.selectedCatId).toBeNull()
    expect(s.items.map(c => c.id)).toEqual(['b'])
  })

  it('keeps the selection when a different cat is deleted', async () => {
    let s = catsReducer(undefined, catsLoaded([cat({ id: 'a' }), cat({ id: 'b' })]))
    s = catsReducer(s, catSelected('a'))
    s = catsReducer(s, catDeleted('b'))
    expect(s.selectedCatId).toBe('a')
  })
})

describe('schedule, items and health reducers', () => {
  it('schedule: upserts by id and deletes', async () => {
    let s = scheduleReducer(undefined, scheduleEventSaved(event({ id: 'a' })))
    s = scheduleReducer(s, scheduleEventSaved(event({ id: 'a', title: 'Dinner' })))
    s = scheduleReducer(s, scheduleEventSaved(event({ id: 'b' })))
    s = scheduleReducer(s, scheduleEventDeleted('b'))
    expect(s.items.map(e => [e.id, e.title])).toEqual([['a', 'Dinner']])
  })

  it('items: upserts items and catalogue products independently', async () => {
    let s = itemsReducer(undefined, householdItemSaved(item({ id: 'x' })))
    s = itemsReducer(s, catalogProductSaved(product({ id: 'x' })))
    s = itemsReducer(s, catalogProductSaved(product({ id: 'x', name: 'Better kibble' })))
    s = itemsReducer(s, householdItemDeleted('x'))
    expect(s.items).toEqual([])
    expect(s.catalog.map(p => p.name)).toEqual(['Better kibble'])
  })

  it('health: upserts by id and deletes', async () => {
    let s = healthReducer(undefined, healthRecordSaved(record({ id: 'a', weightLbs: 9 })))
    s = healthReducer(s, healthRecordSaved(record({ id: 'a', weightLbs: 9.5 })))
    s = healthReducer(s, healthRecordSaved(record({ id: 'b' })))
    s = healthReducer(s, healthRecordDeleted('a'))
    expect(s.records.map(r => r.id)).toEqual(['b'])
  })
})

describe('thunks keep storage and state in step', () => {
  it('cats: load, persist and remove', async () => {
    const store = makeStore()
    await store.dispatch(persistCat(cat({ id: 'a' })))
    await store.dispatch(persistCat(cat({ id: 'b' })))
    await store.dispatch(removeCat('a'))
    expect(store.getState().cats.items.map(c => c.id)).toEqual(['b'])
    expect(getCats().map(c => c.id)).toEqual(['b'])

    const reloaded = makeStore()
    await reloaded.dispatch(loadCats())
    expect(reloaded.getState().cats).toMatchObject({ loaded: true, items: [expect.objectContaining({ id: 'b' })] })
  })

  it('cats: removing one clears its events and readings from state and storage', async () => {
    const store = makeStore()
    await store.dispatch(persistCat(cat({ id: 'a' })))
    await store.dispatch(persistCat(cat({ id: 'b' })))
    await store.dispatch(persistScheduleEvent(event({ id: 'only-a', catIds: ['a'] })))
    await store.dispatch(persistScheduleEvent(event({ id: 'shared', catIds: ['a', 'b'] })))
    await store.dispatch(persistScheduleEvent(event({ id: 'only-b', catIds: ['b'] })))
    await store.dispatch(persistHealthRecord(record({ id: 'ra', catId: 'a' })))
    await store.dispatch(persistHealthRecord(record({ id: 'rb', catId: 'b' })))

    await store.dispatch(removeCat('a'))

    const { schedule, health } = store.getState()
    expect(schedule.items.map(e => [e.id, e.catIds])).toEqual([
      ['shared', ['b']],
      ['only-b', ['b']],
    ])
    expect(health.records.map(r => r.id)).toEqual(['rb'])
    // State and storage must agree exactly, not just roughly.
    expect(getScheduleEvents()).toEqual(schedule.items)
    expect(getHealthRecords()).toEqual(health.records)
  })

  it('cats: a failed save throws and leaves state untouched', async () => {
    const store = makeStore()
    await store.dispatch(persistCat(cat({ id: 'a' })))
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    await expect(store.dispatch(persistCat(cat({ id: 'b' })))).rejects.toThrow(StorageWriteError)
    expect(store.getState().cats.items.map(c => c.id)).toEqual(['a'])
  })

  it('cats: an unreadable collection blocks the delete in state as well as storage', async () => {
    const store = makeStore()
    await store.dispatch(persistCat(cat({ id: 'a' })))
    await store.dispatch(persistScheduleEvent(event({ catIds: ['a'] })))
    localStorage.setItem('catssistant_health_records', '{')
    await expect(store.dispatch(removeCat('a'))).rejects.toThrow(StorageWriteError)
    expect(store.getState().cats.items.map(c => c.id)).toEqual(['a'])
    expect(store.getState().schedule.items).toHaveLength(1)
  })

  it('cats: load applies the storage migration', async () => {
    localStorage.setItem('catssistant_cats', JSON.stringify([{ ...cat(), color: 'Tabby' }]))
    const store = makeStore()
    await store.dispatch(loadCats())
    expect(store.getState().cats.items[0].pattern).toBe('Tabby')
  })

  it('schedule: load, persist and remove', async () => {
    const store = makeStore()
    await store.dispatch(persistScheduleEvent(event({ id: 'a' })))
    await store.dispatch(persistScheduleEvent(event({ id: 'b' })))
    await store.dispatch(removeScheduleEvent('b'))
    expect(getScheduleEvents().map(e => e.id)).toEqual(['a'])

    const reloaded = makeStore()
    await reloaded.dispatch(loadScheduleEvents())
    expect(reloaded.getState().schedule.items).toEqual(store.getState().schedule.items)
    expect(reloaded.getState().schedule.loaded).toBe(true)
  })

  it('items: saves an inline product before the item that references it', async () => {
    const order: string[] = []
    const original = localStorage.setItem.bind(localStorage)
    vi.spyOn(localStorage, 'setItem').mockImplementation((k: string, v: string) => {
      order.push(k)
      original(k, v)
    })
    const store = makeStore()
    await store.dispatch(persistHouseholdItem(item(), product()))
    // The household id is made on the first save of all; the order that matters is the other two.
    expect(order.filter(k => k !== 'catssistant_household')).toEqual([
      'catssistant_catalog_products',
      'catssistant_household_items',
    ])
    expect(store.getState().items.catalog.map(p => p.id)).toEqual(['p1'])
    expect(store.getState().items.items.map(i => i.id)).toEqual(['i1'])
  })

  it('items: leaves the catalogue alone when no new product is given', async () => {
    const store = makeStore()
    await store.dispatch(persistHouseholdItem(item()))
    expect(getCatalogProducts()).toEqual([])
    expect(store.getState().items.catalog).toEqual([])
  })

  it('items: load and remove', async () => {
    const store = makeStore()
    await store.dispatch(persistHouseholdItem(item({ id: 'a' }), product()))
    await store.dispatch(persistHouseholdItem(item({ id: 'b' })))
    await store.dispatch(removeHouseholdItem('a'))
    expect(getHouseholdItems().map(i => i.id)).toEqual(['b'])

    const reloaded = makeStore()
    await reloaded.dispatch(loadItems())
    expect(reloaded.getState().items).toMatchObject({
      loaded: true,
      items: [expect.objectContaining({ id: 'b' })],
      catalog: [expect.objectContaining({ id: 'p1' })],
    })
  })

  it('health: load, persist and remove', async () => {
    const store = makeStore()
    await store.dispatch(persistHealthRecord(record({ id: 'a' })))
    await store.dispatch(persistHealthRecord(record({ id: 'b' })))
    await store.dispatch(removeHealthRecord('a'))
    expect(getHealthRecords().map(r => r.id)).toEqual(['b'])

    const reloaded = makeStore()
    await reloaded.dispatch(loadHealthRecords())
    expect(reloaded.getState().health.records.map(r => r.id)).toEqual(['b'])
  })
})

describe('state matches storage after a save', () => {
  // Storage stamps updatedAt. If a thunk dispatched the record it was given
  // rather than the one storage kept, state would be one field behind storage.
  it('cats, events, health records, items and products all carry the stored updatedAt', async () => {
    const store = makeStore()
    await store.dispatch(persistCat(cat()))
    await store.dispatch(persistScheduleEvent(event()))
    await store.dispatch(persistHealthRecord(record()))
    await store.dispatch(persistHouseholdItem(item(), product()))

    const s = store.getState()
    expect(s.cats.items).toEqual(getCats())
    expect(s.schedule.items).toEqual(getScheduleEvents())
    expect(s.health.records).toEqual(getHealthRecords())
    expect(s.items.items).toEqual(getHouseholdItems())
    expect(s.items.catalog).toEqual(getCatalogProducts())
    for (const saved of [s.cats.items[0], s.schedule.items[0], s.health.records[0], s.items.items[0], s.items.catalog[0]]) {
      expect(saved.updatedAt).toEqual(expect.any(String))
    }
  })

  it('items: an edited product replaces the stored one everywhere, without a second copy', async () => {
    const store = makeStore()
    await store.dispatch(persistHouseholdItem(item({ id: 'a' }), product({ name: 'Kibble' })))
    await store.dispatch(persistHouseholdItem(item({ id: 'b' })))
    await store.dispatch(persistHouseholdItem(item({ id: 'a' }), product({ name: 'Better kibble' })))
    expect(getCatalogProducts().map(p => p.name)).toEqual(['Better kibble'])
    expect(store.getState().items.catalog).toEqual(getCatalogProducts())
    expect(getHouseholdItems().every(i => i.productId === 'p1')).toBe(true)
  })
})
