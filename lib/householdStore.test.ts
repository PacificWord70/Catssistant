import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { householdStore } from '@/lib/householdStore'
import { StorageWriteError } from '@/lib/storageSafety'
import { Cat } from '@/types/cat'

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

const cat = (over: Partial<Cat> = {}): Cat =>
  ({
    id: 'c1',
    name: 'Mochi',
    breed: [],
    weightUnit: 'lbs',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...over,
  }) as Cat

beforeEach(() => installLocalStorage())
afterEach(() => {
  vi.restoreAllMocks()
  const g = globalThis as unknown as { localStorage?: unknown; window?: unknown }
  delete g.localStorage
  delete g.window
})

describe('the local household store', () => {
  it('saves, lists and removes through promises, returning the stamped record', async () => {
    const store = householdStore()
    const saved = await store.cats.save(cat())
    expect(saved.updatedAt).toEqual(expect.any(String))
    expect(await store.cats.list()).toEqual([saved])
    await store.cats.remove('c1')
    expect(await store.cats.list()).toEqual([])
  })

  it('rejects rather than throws when a write fails, as a server call would', async () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const pending = householdStore().cats.save(cat())
    expect(pending).toBeInstanceOf(Promise)
    await expect(pending).rejects.toThrow(StorageWriteError)
  })

  it('reads everything at once for a backup, and writes back only what changed', async () => {
    const store = householdStore()
    await store.cats.save(cat())
    const before = await store.readAll()
    await store.writeAll({ ...before, cats: [] }, before)
    expect(await store.cats.list()).toEqual([])
  })
})
