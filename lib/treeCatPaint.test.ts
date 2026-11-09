import { describe, it, expect } from 'vitest'
import type { Rgba } from '@/lib/catTreeArt'
import {
  fillRegionGaps,
  frameTones,
  keepInnerLines,
  recolourFrame,
  type Rgb,
} from '@/lib/treeCatPaint'

const LINE = [72, 48, 32, 255]
const FILL = [232, 152, 80, 255]
const CLEAR = [0, 0, 0, 0]

function image(pixels: number[][]): Rgba {
  return { data: new Uint8ClampedArray(pixels.flat()), width: pixels.length, height: 1 }
}

describe('frameTones', () => {
  it('takes the commonest colour as fill and the commonest darker one as line', () => {
    const tones = frameTones(image([FILL, FILL, FILL, LINE, LINE, CLEAR]))
    expect(tones.fill).toEqual([232, 152, 80])
    expect(tones.line).toEqual([72, 48, 32])
  })

  it('ignores semi-transparent edge pixels when choosing', () => {
    const edge = [10, 10, 10, 90]
    const tones = frameTones(image([FILL, FILL, LINE, edge, edge, edge]))
    expect(tones.line).toEqual([72, 48, 32])
  })
})

describe('recolourFrame', () => {
  const tones = { fill: [232, 152, 80] as Rgb, line: [72, 48, 32] as Rgb }
  const black: Rgb = [0, 0, 0]
  const white: Rgb = [255, 255, 255]

  it('swaps both ends and keeps an edge pixel the same way along', () => {
    const mid = [152, 100, 56, 255] // halfway between line and fill
    const img = image([LINE, FILL, mid, CLEAR])
    recolourFrame(img, tones, black, () => white)
    expect([...img.data.slice(0, 4)]).toEqual([0, 0, 0, 255])
    expect([...img.data.slice(4, 8)]).toEqual([255, 255, 255, 255])
    const edge = img.data[8]
    expect(edge).toBeGreaterThan(110)
    expect(edge).toBeLessThan(145)
    expect([...img.data.slice(12, 16)]).toEqual([0, 0, 0, 0])
  })

  it('never changes alpha', () => {
    const img = image([
      [72, 48, 32, 40],
      [232, 152, 80, 200],
    ])
    recolourFrame(img, tones, black, () => white)
    expect(img.data[3]).toBe(40)
    expect(img.data[7]).toBe(200)
  })

  it('reads the fill per pixel', () => {
    const img = image([FILL, FILL])
    recolourFrame(img, tones, black, p => (p === 0 ? white : [10, 20, 30]))
    expect([...img.data.slice(4, 7)]).toEqual([10, 20, 30])
  })
})

describe('keepInnerLines', () => {
  // 7x1 row: regions 1 (kept) | line | 5 (left out) | line | 6 (left out)
  const ids = new Uint8Array([1, 1, 0, 5, 0, 6, 6])
  const line = new Uint8Array([0, 0, 255, 0, 255, 0, 0])

  it('keeps a line that borders a kept region and drops one between left-out regions', () => {
    const keep = keepInnerLines(line, ids, new Set([5, 6]), 7, 1, 1)
    expect([...keep]).toEqual([0, 0, 1, 0, 0, 0, 0])
  })

  it('keeps every line when nothing is left out', () => {
    const keep = keepInnerLines(line, ids, new Set(), 7, 1, 1)
    expect([...keep]).toEqual([0, 0, 1, 0, 1, 0, 0])
  })
})

describe('fillRegionGaps', () => {
  it('gives each gap inside the cat its nearest region and leaves outside empty', () => {
    // 5x1: [outside, gap, 2, gap, gap]
    const ids = new Uint8Array([0, 0, 2, 0, 0])
    const inside = new Uint8Array([0, 1, 1, 1, 1])
    expect([...fillRegionGaps(ids, inside, 5, 1)]).toEqual([0, 2, 2, 2, 2])
  })

  it('drops ids that fall outside the cat', () => {
    const ids = new Uint8Array([3, 1])
    const inside = new Uint8Array([0, 1])
    expect([...fillRegionGaps(ids, inside, 2, 1)]).toEqual([0, 1])
  })
})
