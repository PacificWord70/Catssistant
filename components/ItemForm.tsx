'use client'

import { useId, useState, FormEvent } from 'react'
import { Cat } from '@/types/cat'
import { CaloriePer, CatalogProduct, FoodForm, HouseholdItem, ProductCategory, ItemStatus } from '@/types/item'
import { foodFactsFromInput, labelFactsGaps } from '@/lib/foodFacts'
import { PRODUCT_CATEGORIES } from '@/lib/itemAttributes'
import { DELETE_FALLBACK_MESSAGE, errorMessage } from '@/lib/formErrors'
import Dialog, { ConfirmRequest } from '@/components/Dialog'

interface Props {
  cats: Cat[]
  products: CatalogProduct[]
  existing?: HouseholdItem
  /** `product` is a new one, or the item's existing one with the owner's edits. Omitted when untouched. */
  onSave: (item: HouseholdItem, product?: CatalogProduct) => void | Promise<void>
  onCancel: () => void
  onDelete?: () => void | Promise<void>
}

function productLabel(p: CatalogProduct): string {
  return p.brand ? `${p.name} — ${p.brand}` : p.name
}

export default function ItemForm({ cats, products, existing, onSave, onCancel, onDelete }: Props) {
  const existingProduct = existing ? products.find(p => p.id === existing.productId) : undefined

  const [productMode, setProductMode] = useState<'existing' | 'new'>(products.length === 0 ? 'new' : 'existing')
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id ?? '')
  // When editing, these start as the item's product so it can be corrected in
  // place. Products are shared, so the edit reaches every item that uses one.
  const [name, setName] = useState(existingProduct?.name ?? '')
  const [brand, setBrand] = useState(existingProduct?.brand ?? '')
  const [category, setCategory] = useState<ProductCategory>(existingProduct?.category ?? 'Food')
  const [subCategory, setSubCategory] = useState(existingProduct?.subCategory ?? '')
  /* Label facts, kept as text while typing so a half-typed number is not
     coerced; they are parsed once on save. Empty means "not on the label". */
  const facts = existingProduct?.food
  const [foodForm, setFoodForm] = useState<FoodForm | ''>(facts?.form ?? '')
  const [gramsPerCan, setGramsPerCan] = useState(facts?.gramsPerCan?.toString() ?? '')
  const [gramsPerCup, setGramsPerCup] = useState(facts?.gramsPerCup?.toString() ?? '')
  const [kcalAmount, setKcalAmount] = useState(facts?.kcal?.amount.toString() ?? '')
  const [kcalPer, setKcalPer] = useState<CaloriePer>(facts?.kcal?.per ?? 'kg')

  const [status, setStatus] = useState<ItemStatus>(existing?.status ?? 'current')
  const [dateStarted, setDateStarted] = useState(existing?.dateStarted ?? '')
  const [dateEnded, setDateEnded] = useState(existing?.dateEnded ?? '')
  const [catIds, setCatIds] = useState<string[]>(existing?.catIds ?? [])
  const [notes, setNotes] = useState(existing?.notes ?? '')

  const [nameError, setNameError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  /** True while a save is waiting on storage, so a second click cannot save twice. */
  const [saving, setSaving] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  // Every field in one string, so "has anything changed?" is one comparison.
  // The first render's copy is the baseline; useState keeps only that one.
  const missingFacts = labelFactsGaps({
    category,
    food: foodFactsFromInput({ form: foodForm, gramsPerCan, gramsPerCup, kcalAmount, kcalPer }),
  })
  const snapshot = JSON.stringify([productMode, selectedProductId, name, brand, category, subCategory, foodForm, gramsPerCan, gramsPerCup, kcalAmount, kcalPer, status, dateStarted, dateEnded, catIds, notes])
  const [initialSnapshot] = useState(snapshot)
  const dirty = snapshot !== initialSnapshot

  const uid = useId()
  const ids = {
    heading: `${uid}-heading`,
    product: `${uid}-product`,
    name: `${uid}-name`,
    nameError: `${uid}-name-error`,
    brand: `${uid}-brand`,
    category: `${uid}-category`,
    subCategory: `${uid}-sub-category`,
    foodForm: `${uid}-food-form`,
    gramsPerCan: `${uid}-grams-per-can`,
    gramsPerCup: `${uid}-grams-per-cup`,
    kcal: `${uid}-kcal`,
    kcalPer: `${uid}-kcal-per`,
    status: `${uid}-status`,
    dateStarted: `${uid}-date-started`,
    dateEnded: `${uid}-date-ended`,
    cats: `${uid}-cats`,
    notes: `${uid}-notes`,
    saveError: `${uid}-save-error`,
  }

  const inputClass = 'w-full px-4 py-2.5 rounded-2xl border border-brand-tan/50 focus:outline-none focus:ring-2 focus:ring-brand-orange/40 bg-white'
  const labelClass = 'block text-sm font-medium text-brand-charcoal mb-1'
  const required = <span className="text-brand-orange" aria-hidden="true">*</span>

  function toggleCat(id: string) {
    setCatIds(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id])
  }

  function handleStatusChange(next: ItemStatus) {
    setStatus(next)
    if (next === 'current') setDateEnded('')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (saving) return
    setSaveError(null)

    let productId: string
    let product: CatalogProduct | undefined

    const editingProduct = !!existing && !!existingProduct
    const pickingExisting = !existing && productMode === 'existing' && products.length > 0
    // This used to return silently, so Save simply did nothing.
    if ((editingProduct || (!existing && !pickingExisting)) && !name.trim()) {
      setNameError('Give the product a name.')
      document.getElementById(ids.name)?.focus()
      return
    }
    const productFields = {
      name: name.trim(),
      brand: brand.trim() || undefined,
      category,
      subCategory: subCategory.trim() || undefined,
      // Parsed once here; blank or nonsense is "not on the label", never zero.
      food: category === 'Food' ? foodFactsFromInput({ form: foodForm, gramsPerCan, gramsPerCup, kcalAmount, kcalPer }) : undefined,
    }

    if (existing) {
      productId = existing.productId
      // Only passed on when something changed: saving bumps the product's
      // updatedAt, which should mean the owner actually edited it.
      if (
        existingProduct &&
        (productFields.name !== existingProduct.name ||
          productFields.brand !== (existingProduct.brand || undefined) ||
          productFields.category !== existingProduct.category ||
          productFields.subCategory !== (existingProduct.subCategory || undefined) ||
          JSON.stringify(productFields.food ?? null) !== JSON.stringify(existingProduct.food ?? null))
      ) {
        product = { ...existingProduct, ...productFields }
      }
    } else if (pickingExisting) {
      // The select always holds one of the listed products, so this is not
      // something the owner can get wrong.
      productId = selectedProductId || products[0].id
    } else {
      /* An owner's own product. It works in their app at once, and stays
         unverified until it has been checked before it can join the shared
         catalog — nothing acts on that flag yet. */
      product = { id: crypto.randomUUID(), ...productFields, source: 'owner', review: 'unverified', createdAt: new Date().toISOString() }
      productId = product.id
    }

    const item: HouseholdItem = {
      id: existing?.id ?? crypto.randomUUID(),
      productId,
      status,
      dateStarted: dateStarted || undefined,
      dateEnded: status === 'past' ? (dateEnded || undefined) : undefined,
      catIds,
      notes: notes.trim() || undefined,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    }

    // The page's handler writes to storage, which can fail — when the browser
    // is out of room, say. The modal stays open with the entry intact and the
    // reason shown, rather than the save vanishing.
    setSaving(true)
    try {
      await onSave(item, product)
    } catch (err) {
      setSaveError(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const deleteConfirm: ConfirmRequest | null =
    confirmingDelete && existing && onDelete
      ? {
          title: 'Delete this item?',
          message: (
            <p>
              {existingProduct ? <>“{productLabel(existingProduct)}”</> : 'This item'} will be removed from your
              household items. The product stays in your catalog. This can’t be undone.
            </p>
          ),
          confirmLabel: 'Delete item',
          cancelLabel: 'Keep it',
          danger: true,
          onCancel: () => setConfirmingDelete(false),
          onConfirm: async () => {
            setConfirmingDelete(false)
            try {
              await onDelete()
            } catch (err) {
              setSaveError(errorMessage(err, DELETE_FALLBACK_MESSAGE))
            }
          },
        }
      : null

  const toggleClass = (on: boolean) =>
    `flex-1 py-2 rounded-xl text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40 ${on ? 'bg-white shadow-sm text-brand-brown' : 'text-brand-slate'}`

  // Shared by "Add new product" and editing an item's product, so the two
  // cannot drift apart.
  const productInputs = (
    <>
      <div>
        <label htmlFor={ids.name} className={labelClass}>
          Name {required}
        </label>
        <input
          id={ids.name}
          type="text" required value={name}
          onChange={e => { setName(e.target.value); if (e.target.value.trim()) setNameError(null) }}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? ids.nameError : undefined}
          className={nameError ? inputClass.replace('border-brand-tan/50', 'border-red-400') : inputClass}
        />
        {nameError && <p id={ids.nameError} className="text-xs text-red-700 mt-1 px-1">{nameError}</p>}
      </div>
      <div>
        <label htmlFor={ids.brand} className={labelClass}>Brand</label>
        <input id={ids.brand} type="text" value={brand} onChange={e => setBrand(e.target.value)} className={inputClass} />
      </div>
      <div>
        <label htmlFor={ids.category} className={labelClass}>
          Category {required}
        </label>
        <select id={ids.category} required value={category} onChange={e => setCategory(e.target.value as ProductCategory)} className={inputClass}>
          {PRODUCT_CATEGORIES.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={ids.subCategory} className={labelClass}>Sub-category</label>
        <input
          id={ids.subCategory}
          type="text"
          placeholder='e.g. "Wet Food"'
          value={subCategory}
          onChange={e => setSubCategory(e.target.value)}
          className={inputClass}
        />
      </div>
      {/* Read off the label. Every one is optional: a meal plan saves without
          them, and Health converts what the facts allow and names the cats it
          cannot chart. Numbers stay text until save so typing is never fought. */}
      {category === 'Food' && (
        <fieldset className="rounded-2xl border border-brand-tan/40 p-4 space-y-3">
          <legend className="px-1 text-sm font-medium text-brand-charcoal">From the label (optional)</legend>
          <p className="text-xs text-brand-brown/55 -mt-1">
            These let Health chart this food in grams and calories, whether a meal is written in cans, cups, grams or ounces.
          </p>
          {/* Worked out from what is typed, so it shrinks as the label is filled in. */}
          {missingFacts.length > 0 && (
            <p className="text-xs text-brand-orange">Still missing: {missingFacts.join(', ')}</p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor={ids.foodForm} className={labelClass}>Form</label>
              <select id={ids.foodForm} value={foodForm} onChange={e => setFoodForm(e.target.value as FoodForm | '')} className={inputClass}>
                <option value="">Not sure</option>
                <option value="wet">Wet</option>
                <option value="dry">Dry</option>
              </select>
            </div>
            <div>
              <label htmlFor={ids.gramsPerCan} className={labelClass}>Net weight per can (g)</label>
              <input id={ids.gramsPerCan} type="number" min="1" step="1" inputMode="decimal" placeholder="e.g. 156" value={gramsPerCan} onChange={e => setGramsPerCan(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor={ids.gramsPerCup} className={labelClass}>Grams per cup</label>
              <input id={ids.gramsPerCup} type="number" min="1" step="1" inputMode="decimal" placeholder="e.g. 110" value={gramsPerCup} onChange={e => setGramsPerCup(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor={ids.kcal} className={labelClass}>Calories</label>
              <div className="flex gap-2">
                <input id={ids.kcal} type="number" min="1" step="1" inputMode="decimal" placeholder="e.g. 3700" value={kcalAmount} onChange={e => setKcalAmount(e.target.value)} className={`${inputClass} min-w-0 flex-1`} />
                <select aria-label="Calories per" id={ids.kcalPer} value={kcalPer} onChange={e => setKcalPer(e.target.value as CaloriePer)} className="px-2 py-2.5 rounded-2xl border border-brand-tan/50 focus:outline-none focus:ring-2 focus:ring-brand-orange/40 bg-white text-sm">
                  <option value="kg">per kg</option>
                  <option value="100g">per 100 g</option>
                  <option value="can">per can</option>
                  <option value="cup">per cup</option>
                </select>
              </div>
            </div>
          </div>
        </fieldset>
      )}
    </>
  )

  return (
    <Dialog labelledBy={ids.heading} onClose={onCancel} dirty={dirty} confirm={deleteConfirm}>
        <h2 id={ids.heading} className="font-display text-2xl text-brand-brown mb-5">{existing ? 'Edit Item' : 'Add Item'}</h2>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>

          {/* ── Product ───────────────────────────────────────── */}
          {existing ? (
            existingProduct ? (
              <>
                {productInputs}
                <p className="text-xs text-brand-brown/60 px-1">
                  Changes to the product show on every item that uses it.
                </p>
              </>
            ) : (
              <div>
                <span className={labelClass}>Product</span>
                <p className="px-4 py-2.5 rounded-2xl bg-brand-tan/10 text-brand-charcoal text-sm">Unknown product</p>
              </div>
            )
          ) : (
            <>
              {products.length > 0 && (
                <div role="group" aria-label="Product source" className="flex gap-2 bg-brand-tan/10 rounded-2xl p-1">
                  <button
                    type="button"
                    aria-pressed={productMode === 'existing'}
                    onClick={() => setProductMode('existing')}
                    className={toggleClass(productMode === 'existing')}
                  >
                    Pick existing product
                  </button>
                  <button
                    type="button"
                    aria-pressed={productMode === 'new'}
                    onClick={() => setProductMode('new')}
                    className={toggleClass(productMode === 'new')}
                  >
                    Add new product
                  </button>
                </div>
              )}

              {productMode === 'existing' && products.length > 0 ? (
                <div>
                  <label htmlFor={ids.product} className={labelClass}>
                    Product {required}
                  </label>
                  <select
                    id={ids.product}
                    required
                    value={selectedProductId}
                    onChange={e => setSelectedProductId(e.target.value)}
                    className={inputClass}
                  >
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{productLabel(p)}</option>
                    ))}
                  </select>
                </div>
              ) : (
                productInputs
              )}
            </>
          )}

          {/* ── Usage ─────────────────────────────────────────── */}
          <div>
            <label htmlFor={ids.status} className={labelClass}>Status</label>
            <select id={ids.status} value={status} onChange={e => handleStatusChange(e.target.value as ItemStatus)} className={inputClass}>
              <option value="current">Current</option>
              <option value="past">Past</option>
            </select>
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
              <label htmlFor={ids.dateStarted} className={labelClass}>Date started</label>
              <input id={ids.dateStarted} type="date" value={dateStarted} onChange={e => setDateStarted(e.target.value)} className={inputClass} />
            </div>
            {status === 'past' && (
              <div className="flex-1">
                <label htmlFor={ids.dateEnded} className={labelClass}>Date ended</label>
                <input id={ids.dateEnded} type="date" value={dateEnded} onChange={e => setDateEnded(e.target.value)} className={inputClass} />
              </div>
            )}
          </div>

          <fieldset className="min-w-0">
            <legend className={labelClass}>Cats</legend>
            <div className="grid grid-cols-2 gap-2 bg-brand-tan/10 rounded-2xl p-4">
              {cats.map(c => (
                <label key={c.id} htmlFor={`${ids.cats}-${c.id}`} className="flex items-center gap-2 text-sm text-brand-charcoal">
                  <input
                    id={`${ids.cats}-${c.id}`}
                    type="checkbox"
                    checked={catIds.includes(c.id)}
                    onChange={() => toggleCat(c.id)}
                    className="rounded border-brand-tan/50 text-brand-orange focus:ring-brand-orange/40"
                  />
                  {c.name}
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor={ids.notes} className={labelClass}>Notes</label>
            <textarea id={ids.notes} value={notes} onChange={e => setNotes(e.target.value)} rows={2} className={`${inputClass} resize-none`} />
          </div>

          {saveError && (
            <p id={ids.saveError} role="alert" className="text-sm text-red-700">
              {saveError}
            </p>
          )}

          <div className="flex gap-3 pt-2">
            <button type="submit" disabled={saving} aria-describedby={saveError ? ids.saveError : undefined} className="flex-1 py-3 bg-brand-orange text-white rounded-2xl font-semibold hover:bg-brand-orange/90 transition-colors shadow-soft disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40 focus-visible:ring-offset-2">
              {saving ? 'Saving…' : 'Save'}
            </button>
            <button type="button" onClick={onCancel} className="px-6 py-3 bg-white text-brand-brown border border-brand-tan rounded-2xl font-medium hover:bg-brand-tan/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40">
              Cancel
            </button>
            {existing && onDelete && (
              <button type="button" onClick={() => setConfirmingDelete(true)} className="px-4 py-3 text-red-700 hover:text-red-800 transition-colors text-sm font-medium rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40">
                Delete
              </button>
            )}
          </div>
        </form>
    </Dialog>
  )
}
