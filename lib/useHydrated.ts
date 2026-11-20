import { useSyncExternalStore } from 'react'

const noSubscribe = () => () => {}

/**
 * False while React hydrates server HTML, true from then on.
 *
 * A page that reads `useSearchParams` sits under a Suspense boundary, and a
 * Suspense boundary hydrates after the rest of the page — by which time
 * StoreProvider's effect has already loaded the store. Without this, the
 * first client render shows data where the server sent nothing, and React
 * throws the tree away as a hydration mismatch. The server snapshot is what
 * hydration reads, so it matches; the switch to true needs no effect.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
}
