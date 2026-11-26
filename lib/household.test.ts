import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { forSave, localHouseholdId, withoutHousehold } from '@/lib/household'
import { readAllCollections, saveCat } from '@/lib/storage'
import { StorageWriteError } from '@/lib/storageSafety'
import { buildBackup, parseBackup, planMerge } from '@/lib/backup'
import { Cat } from '@/types/cat'

const KEY = 'catssistant_household'

const cat = (over: Partial<Cat> = {}): Cat =>
  ({
    id: 'c1',
    name: 'Mochi',
    breed: [],
    weightUnit: 'lbs',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...over,
  }) as Cat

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

beforeEach(() => installLocalStorage())
afterEach(() => {
  vi.restoreAllMocks()
  const g = globalThis as unknown as { localStorage?: unknown; window?: unknown }
  delete g.localStorage
  delete g.window
})

describe('the household id', () => {
  it('does not exist until something is saved', () => {
    expect(localStorage.getItem(KEY)).toBeNull()
    saveCat(cat())
    expect(localStorage.getItem(KEY)).not.toBeNull()
  })

  it('is a random UUID, the same for every save in this browser', () => {
    const first = localHouseholdId()
    expect(first).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(localHouseholdId()).toBe(first)
    expect(saveCat(cat()).householdId).toBe(first)
  })

  it('is kept on a record that already has one', () => {
    expect(forSave(cat({ householdId: 'elsewhere' })).householdId).toBe('elsewhere')
  })

  it('refuses the save with the "no room" message when it cannot be kept', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(() => saveCat(cat())).toThrow(StorageWriteError)
    expect(() => saveCat(cat())).toThrow(/enough room/)
  })
})

describe('backups never carry it', () => {
  it('is left out of an exported file', () => {
    saveCat(cat())
    const file = JSON.stringify(buildBackup(readAllCollections()))
    expect(file).not.toContain('householdId')
    expect(file).not.toContain(localHouseholdId())
  })

  it('is dropped from a file being imported', () => {
    const file = JSON.stringify(
      buildBackup({
        cats: [cat()],
        scheduleEvents: [],
        healthRecords: [],
        catalogProducts: [],
        householdItems: [],
      }),
    ).replace('"id":"c1"', '"id":"c1","householdId":"injected"')
    expect(file).toContain('injected')
    expect(JSON.stringify(parseBackup(file))).not.toContain('injected')
  })

  it('does not make a record look changed against its own backup', () => {
    saveCat(cat())
    const device = readAllCollections()
    const plan = planMerge(device, parseBackup(JSON.stringify(buildBackup(device))))
    expect(plan.hasChanges).toBe(false)
    expect(plan.counts.cats.unchanged).toBe(1)
  })

  it('withoutHousehold leaves a record without one untouched', () => {
    const plain = cat()
    expect(withoutHousehold(plain)).toBe(plain)
  })
})
