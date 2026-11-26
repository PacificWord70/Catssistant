import { CatalogProduct, HouseholdItem } from '@/types/item'
import { readList, readListForWrite, upsertById, writeList } from '@/lib/storageSafety'
import { migrateProduct } from '@/lib/foodFacts'
import { forSave } from '@/lib/household'
import { buryById, live, Stored } from '@/lib/tombstones'

/** Exported for the whole-app read and write in lib/storage.ts that backups use. */
export const CATALOG_KEY = 'catssistant_catalog_products'
export const ITEMS_KEY = 'catssistant_household_items'

/** Label facts are cleaned on read (see migrateProduct); the stored shape is left as it is. */
export function getCatalogProducts(): CatalogProduct[] {
  return live(readList<Stored<CatalogProduct>>(CATALOG_KEY)).map(migrateProduct)
}

export function getCatalogProductById(id: string): CatalogProduct | undefined {
  return getCatalogProducts().find(p => p.id === id)
}

/** Returns the product as stored, with `updatedAt` stamped — dispatch that one. */
export function saveCatalogProduct(product: CatalogProduct): CatalogProduct {
  const saved = forSave(product)
  writeList(CATALOG_KEY, upsertById(readListForWrite<Stored<CatalogProduct>>(CATALOG_KEY), saved))
  return saved
}

export function deleteCatalogProduct(id: string): void {
  const products = readListForWrite<Stored<CatalogProduct>>(CATALOG_KEY)
  const next = buryById(products, id)
  if (next !== products) writeList(CATALOG_KEY, next)
}

export function getHouseholdItems(): HouseholdItem[] {
  return live(readList<Stored<HouseholdItem>>(ITEMS_KEY))
}

export function getHouseholdItemById(id: string): HouseholdItem | undefined {
  return getHouseholdItems().find(i => i.id === id)
}

/** Returns the item as stored, with `updatedAt` stamped — dispatch that one. */
export function saveHouseholdItem(item: HouseholdItem): HouseholdItem {
  const saved = forSave(item)
  writeList(ITEMS_KEY, upsertById(readListForWrite<Stored<HouseholdItem>>(ITEMS_KEY), saved))
  return saved
}

export function deleteHouseholdItem(id: string): void {
  const items = readListForWrite<Stored<HouseholdItem>>(ITEMS_KEY)
  const next = buryById(items, id)
  if (next !== items) writeList(ITEMS_KEY, next)
}
