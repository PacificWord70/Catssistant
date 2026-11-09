import type { Rgba } from '@/lib/catTreeArt'

/**
 * Recolouring Heidi's drawn tree cats (public/images/cats/) by coat, without
 * moving a line.
 *
 * Each frame is her drawing already filled in one flat colour, with its lines
 * in a single darker colour and anti-aliased edges between the two. Every
 * pixel is therefore some mix of "line" and "fill", and how far along that mix
 * it sits is read from its lightness. Recolouring keeps that position and only
 * swaps the two ends, so the edges stay exactly as smooth as she exported
 * them and no pixel changes from line to fill or back.
 *
 * Works on raw RGBA so it can be tested without a canvas.
 */

export type Rgb = [number, number, number]

/** Perceived lightness, 0..255. */
export function lightness([r, g, b]: Rgb): number {
  return 0.299 * r + 0.587 * g + 0.114 * b
}

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/**
 * The frame's own fill and line colours. The fill is the most common opaque
 * colour, since the body is the largest thing in every frame; the line is the
 * most common colour clearly darker than it. Colours are binned so the few
 * shades of a hand-exported fill count as one.
 */
export function frameTones(img: Rgba): { fill: Rgb; line: Rgb } {
  const { data } = img
  const bins = new Map<number, { n: number; sum: Rgb }>()
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] !== 255) continue
    const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3)
    const bin = bins.get(key) ?? { n: 0, sum: [0, 0, 0] }
    bin.n++
    bin.sum[0] += data[i]
    bin.sum[1] += data[i + 1]
    bin.sum[2] += data[i + 2]
    bins.set(key, bin)
  }
  const ranked = [...bins.values()]
    .sort((a, b) => b.n - a.n)
    .map(({ n, sum }) => sum.map(c => c / n) as Rgb)
  const fill = ranked[0] ?? [255, 255, 255]
  const line = ranked.find(c => lightness(c) < lightness(fill) - 20) ?? [0, 0, 0]
  return { fill, line }
}

/**
 * Repaints a frame in place: line pixels become `line`, fill pixels become
 * whatever `fillAt` gives for that pixel, and the anti-aliased pixels between
 * keep their position on the way from one to the other. Alpha is untouched.
 *
 * `fillAt` takes the pixel's index (not its byte offset), so a region map in
 * the frame's own grid can be read directly.
 */
export function recolourFrame(
  img: Rgba,
  tones: { fill: Rgb; line: Rgb },
  line: Rgb,
  fillAt: (pixel: number) => Rgb,
): void {
  const { data } = img
  const from = lightness(tones.line)
  const span = Math.max(1, lightness(tones.fill) - from)
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue
    const own: Rgb = [data[i], data[i + 1], data[i + 2]]
    const t = Math.min(1, Math.max(0, (lightness(own) - from) / span))
    const fill = fillAt(i / 4)
    data[i] = line[0] + (fill[0] - line[0]) * t
    data[i + 1] = line[1] + (fill[1] - line[1]) * t
    data[i + 2] = line[2] + (fill[2] - line[2]) * t
  }
}

/**
 * Which inner-line pixels to keep when some regions are left out: a line pixel
 * stays if any region within `radius` of it is one that is kept. A line that
 * only ever borders left-out regions — the one dividing a tail from its tip —
 * goes; a line between a kept region and a left-out one stays. `ids` is the
 * region map in the line layer's own grid, 0 for outside. Returns 1 to keep.
 */
export function keepInnerLines(
  lineAlpha: Uint8ClampedArray | Uint8Array,
  ids: Uint8Array,
  leftOut: Set<number>,
  width: number,
  height: number,
  radius = 6,
): Uint8Array {
  const keep = new Uint8Array(width * height)
  for (let p = 0; p < keep.length; p++) {
    if (!lineAlpha[p]) continue
    const x = p % width
    const y = (p - x) / width
    search: for (let dy = -radius; dy <= radius; dy++) {
      const yy = y + dy
      if (yy < 0 || yy >= height) continue
      for (let dx = -radius; dx <= radius; dx++) {
        const xx = x + dx
        if (xx < 0 || xx >= width) continue
        const id = ids[yy * width + xx]
        if (id && !leftOut.has(id)) {
          keep[p] = 1
          break search
        }
      }
    }
  }
  return keep
}

/**
 * Gives every pixel inside the cat a region id. A region map resampled onto a
 * smaller frame leaves gaps along the outline, where her line covers the
 * map's edge at one size and not the other; each gap takes the id of the
 * nearest pixel that has one, spreading outward a ring at a time. `ids` uses
 * 0 for "none". Returns a new array; pixels outside the cat stay 0.
 */
export function fillRegionGaps(
  ids: Uint8Array,
  inside: Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  const out = ids.slice()
  let frontier: number[] = []
  for (let p = 0; p < out.length; p++) {
    if (!inside[p]) out[p] = 0
    else if (out[p]) frontier.push(p)
  }
  while (frontier.length) {
    const next: number[] = []
    for (const p of frontier) {
      const x = p % width
      const y = (p - x) / width
      const around = [
        x > 0 ? p - 1 : -1,
        x < width - 1 ? p + 1 : -1,
        y > 0 ? p - width : -1,
        y < height - 1 ? p + width : -1,
      ]
      for (const q of around) {
        if (q < 0 || !inside[q] || out[q]) continue
        out[q] = out[p]
        next.push(q)
      }
    }
    frontier = next
  }
  return out
}
