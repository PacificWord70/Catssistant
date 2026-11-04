import { describe, it, expect } from 'vitest'
import { PORTRAIT_REGIONS } from '@/lib/portraitRegions'

/** How many regions of a pose carry each part name. */
function counts(pose: keyof typeof PORTRAIT_REGIONS): Record<string, number> {
  const out: Record<string, number> = {}
  for (const part of Object.values(PORTRAIT_REGIONS[pose])) out[part] = (out[part] ?? 0) + 1
  return out
}

describe('PORTRAIT_REGIONS', () => {
  /* The two sitting poses are the same body with a different tail, read off
     numbered renders of their maps: one tip per ear, a haunch each side and
     four paws. Two names swapped between ids keep these counts, so the
     specific ids that were once swapped are pinned below as well. */
  it.each(['sit-tail-out', 'sit-tail-curl'] as const)(
    '%s names each part as often as the drawing has it',
    pose => {
      expect(counts(pose)).toEqual({
        head: 1,
        leg: 2,
        bib: 1,
        tail: 1,
        tailTip: 1,
        earInner: 2,
        earTipLeft: 1,
        earTipRight: 1,
        haunch: 2,
        paw: 4,
      })
    },
  )

  it('sit-tail-curl: region 10 is the left ear tip and 11 the right haunch', () => {
    expect(PORTRAIT_REGIONS['sit-tail-curl'][10]).toBe('earTipLeft')
    expect(PORTRAIT_REGIONS['sit-tail-curl'][11]).toBe('haunch')
  })
})
