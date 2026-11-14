'use client'

import Link from 'next/link'
import { useEffect, useState, type CSSProperties } from 'react'
import { loadLayers, tintLines, type PoseLayers } from '@/components/CatPortrait'
import { buildExampleHousehold } from '@/lib/exampleHousehold'
import { todayKey } from '@/lib/dateKeys'
import { portraitPlan, type Pose } from '@/lib/portrait'
import { PORTRAIT_REGIONS, type Part as PortraitPart } from '@/lib/portraitRegions'
import {
  fillRegionGaps,
  frameTones,
  hexToRgb,
  keepInnerLines,
  recolourFrame,
  type Rgb,
} from '@/lib/treeCatPaint'
import {
  clearRect,
  cropRect,
  dilate,
  extractMasked,
  floodMask,
  lineMask,
  recolourLines,
  type Rect,
  type Rgba,
} from '@/lib/catTreeArt'

/* Where the nav buttons sit on the drawing, in its own pixel coordinates
   (811x1211). Numbered to match the labelled reference, so re-assigning a
   button is a one-number change.

     1  top perch          5  low shelf, left
     2  left perch         6  hammock
     3  box doorway        7  ledge, right
     4  crescent shelf

   Spot 5 is currently unused — there are seven places to sit and six buttons.
   The small left ledge is the one that looks least empty without a button on
   it; an empty hammock reads as a missing link.

   Positions are turned into percentages below rather than being hard-coded as
   percentages, so they stay readable against the artwork they came from. */
const ART = { width: 811, height: 1211 }
const SRC = '/images/cat-tree.png'

const SPOTS = {
  1: { x: 531, y: 40 },
  2: { x: 266, y: 226 },
  3: { x: 531, y: 470 },
  4: { x: 135, y: 609 },
  5: { x: 175, y: 800 },
  6: { x: 449, y: 1018 },
  7: { x: 712, y: 758 },
} as const

/* Height of one button, in ems of its own text. Nudges below are counted in
   these rather than in artwork pixels: the buttons keep their size when the
   drawing scales down, so their spacing should be measured against themselves,
   not against the picture behind them. */
const LINE = 2.27

/* The drawing's outline, lifted from pure black to a warm cocoa. Black was the
   darkest thing on the page and made the drawing read as marker on paper; the
   cocoa sits with the brand browns. It must stay darker than every fill on all
   three channels — see recolourLines — and the door (#6B4A34) is the closest. */
const OUTLINE: [number, number, number] = [0x4a, 0x35, 0x27]

/* Gap between the drawing's edge and a callout label, in artwork pixels. */
const CALLOUT_GAP = 40

/* Each perch's part of the drawing, picked out so hovering its label can light
   it up. `seeds` flood the fill under them; `rect` takes the linework inside it,
   for the ledge, which is only a line. */
type Region = { seeds: [number, number][] } | { rect: Rect }

interface Perch {
  href: string
  label: string
  blurb: string
  /** On-perch pill, used on narrow screens. */
  spot: keyof typeof SPOTS
  /** `lines` nudges the pill off its spot — negative up, positive down. Kept
      separate from SPOTS so those stay honest about where the artwork's perches
      actually are, and so the spacing can be retuned without losing them. */
  lines: number
  /** Callout, used from md up: which side its label sits on, and the point on
      the perch its leader line ends at. The label lines up with that point. */
  side: 'left' | 'right'
  dot: { x: number; y: number }
  region: Region
}

/* Each page sits where its cat will: the spot's place in the drawing is meant
   to say something about the page, which is why Shopping is not on the
   hammock. The cats are Heidi's drawings to come, and the same six characters
   make up the example household (lib/exampleHousehold.ts).

     Cat house     My Cats      Biscuit peeks out of the doorway — home
     Top bed       Shopping     Noodle swats the dangling toy
     2nd top bed   Schedule     Miso stares, because he knows when dinner is
     Half-moon     Health Home  Pepper loafs in the bowl, which reads as a scale
     Hammock       About        Mochi naps — the most trusting picture there is
     Ledge         Resources    Pickle, a kitten still learning, on the smallest spot

   Listed in nav order, which is also the keyboard order of the labels. */
const PERCHES: Perch[] = [
  {
    href: '/cats', label: 'My Cats', blurb: 'A profile for every cat',
    spot: 3, lines: 2.5, side: 'right', dot: { x: 668, y: 452 },
    region: { seeds: [[400, 500], [531, 470], [430, 390]] },
  },
  {
    href: '/health', label: 'Health Home', blurb: 'Weight and checkups',
    spot: 4, lines: 1.4, side: 'left', dot: { x: 72, y: 600 },
    region: { seeds: [[135, 609]] },
  },
  {
    href: '/schedule', label: 'Schedule', blurb: 'Feeding, meds and vet visits',
    spot: 2, lines: 0.9, side: 'left', dot: { x: 162, y: 226 },
    region: { seeds: [[266, 226]] },
  },
  {
    href: '/shopping', label: 'Shopping', blurb: 'Coming soon',
    spot: 1, lines: 1, side: 'right', dot: { x: 636, y: 38 },
    region: { seeds: [[530, 38]] },
  },
  {
    href: '/resources', label: 'Resources', blurb: 'Guides and breed notes',
    spot: 7, lines: 0.75, side: 'right', dot: { x: 744, y: 767 },
    region: { rect: { x: 664, y: 758, w: 112, h: 20 } },
  },
  {
    href: '/about', label: 'About', blurb: 'Who makes Catssistant',
    spot: 6, lines: 1.5, side: 'left', dot: { x: 420, y: 1040 },
    region: { seeds: [[449, 1040]] },
  },
]

/**
 * Where a portrait pose's layers land on a tree frame that is the same drawing
 * at another size: frame pixel = layer pixel × scale + (x, y), with the layer
 * mirrored first when `flip` is set (x is then where the layer's left edge
 * lands, its right edge being x − width × scale). Found by searching scale
 * and offset for the closest fit between the two outlines, then checked by
 * overlaying them.
 */
interface LayerFit {
  pose: Pose
  scale: number
  x: number
  y: number
  flip?: boolean
  /**
   * Parts this frame draws differently from the pose — a tail moved for the
   * tree. Their regions all take the `as` part's colour, and the inner lines
   * that only divide them from each other (a tail-tip line) are left out, since
   * on this frame they would cross the part in the wrong place.
   */
  redrawn?: { parts: PortraitPart[]; as: PortraitPart }
}

/* The cats on the tree — Heidi's drawings, one per page, each sitting on the
   spot its page links from (see the PERCHES comment), and each one of the six
   example cats (lib/exampleHousehold.ts), coloured by that cat's coat. Each
   has a second pose shown while its label is hovered. A cat can reach past
   the drawing's edge — Noodle lies above the top bed — so each carries its own
   box in the artwork's coordinates rather than sharing the tree's canvas.

   Every frame is recoloured in the same colours CatPortrait gives that cat on
   My Cats. A patterned coat also needs her thin inner lines to know where the
   bib, paws and tips are; `layers` points a frame at the portrait pose that is
   the same drawing, whose inner lines and region map then do that:

     Miso      rest sit-tail-curl, hover sit-tail-out
     Pickle    rest sit-tail-out,  hover kitten
     Biscuit   rest sit-tail-out (mirrored), hover kitten (mirrored)

   Biscuit's resting tail is drawn lower than the portrait's, so on that frame
   the tail is one colour with no tip line (see LayerFit.redrawn). */
const CATS: {
  href: string
  name: string
  rect: Rect
  hoverRect: Rect
  /**
   * Lies *in* its perch: the cat is drawn behind the tree so the bowl or sling
   * covers its body, and these parts are drawn again in front of it — a tail
   * draped over the edge, a head resting on it. Each needs a `-head` or
   * `-tail` image per pose, lifted from the drawing's own closed shapes.
   */
  inFront?: ('head' | 'tail')[]
  layers?: { rest?: LayerFit; hover?: LayerFit }
}[] = [
  {
    href: '/cats', name: 'Biscuit',
    rect: { x: 463, y: 414, w: 180, h: 180 }, hoverRect: { x: 450, y: 403, w: 193, h: 191 },
    layers: {
      // Fitted on the head and body only: the tail is the one part redrawn.
      rest: {
        pose: 'sit-tail-out', scale: 0.436, x: 185.69, y: 10.28, flip: true,
        redrawn: { parts: ['tail', 'tailTip'], as: 'tail' },
      },
      hover: { pose: 'kitten', scale: 1.015, x: 192.13, y: 4.09, flip: true },
    },
  },
  { href: '/shopping', name: 'Noodle', rect: { x: 456, y: -132, w: 231, h: 229 }, hoverRect: { x: 456, y: -132, w: 231, h: 229 } },
  {
    href: '/schedule', name: 'Miso', inFront: [],
    rect: { x: 179, y: 61, w: 155, h: 179 }, hoverRect: { x: 138, y: 61, w: 196, h: 179 },
    layers: {
      rest: { pose: 'sit-tail-curl', scale: 0.4388, x: 10.17, y: 9.17 },
      hover: { pose: 'sit-tail-out', scale: 0.4377, x: 10.19, y: 9.19 },
    },
  },
  { href: '/health', name: 'Pepper', inFront: ['tail'], rect: { x: 36, y: 514, w: 204, h: 147 }, hoverRect: { x: 36, y: 514, w: 203, h: 161 } },
  { href: '/about', name: 'Mochi', inFront: ['head', 'tail'], rect: { x: 323, y: 933, w: 222, h: 147 }, hoverRect: { x: 348, y: 933, w: 197, h: 153 } },
  {
    href: '/resources', name: 'Pickle',
    rect: { x: 678, y: 684, w: 94, h: 94 }, hoverRect: { x: 678, y: 680, w: 101, h: 98 },
    layers: {
      rest: { pose: 'sit-tail-out', scale: 0.185, x: 6.31, y: 14.01 },
      hover: { pose: 'kitten', scale: 0.44, x: 8.68, y: 9.58 },
    },
  },
]

type CatDef = (typeof CATS)[number]
type Part = 'whole' | 'head' | 'tail'

/** The file for one frame, or one in-front piece of it. */
function frameFile(cat: CatDef, hover: boolean, part: Part): string {
  return `/images/cats/cat-${cat.name.toLowerCase()}${hover ? '-hover' : ''}${part === 'whole' ? '' : `-${part}`}.png`
}

/* The two toys hang free, so they are lifted out of the drawing and swung on
   their strings. `rect` holds the string and ball and nothing else; `pivot` is
   where the string meets its shelf. */
const PENDULUMS: { rect: Rect; pivot: { x: number; y: number }; className: string }[] = [
  { rect: { x: 622, y: 67, w: 82, h: 180 }, pivot: { x: 655, y: 64 }, className: 'cat-tree-sway' },
  { rect: { x: 95, y: 806, w: 89, h: 192 }, pivot: { x: 133, y: 803 }, className: 'cat-tree-sway cat-tree-sway-late' },
]

/* Fine paper grain, laid over the drawing only: a tile of cocoa speckles,
   mostly near-clear with the odd darker fleck. Cubing the random value is what
   keeps it sparse — the mean lands around 1% — so it reads as tooth in the
   paper rather than as a wash over the colours. */
function makeGrain(): string {
  const size = 160
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  for (let i = 0; i < img.data.length; i += 4) {
    img.data.set([OUTLINE[0], OUTLINE[1], OUTLINE[2], Math.random() ** 3 * 12], i)
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL('image/png')
}

const pct = (n: number, of: number) => `${(n / of) * 100}%`

function boxStyle(rect: Rect): CSSProperties {
  return {
    position: 'absolute',
    left: pct(rect.x, ART.width),
    top: pct(rect.y, ART.height),
    width: pct(rect.w, ART.width),
    height: pct(rect.h, ART.height),
  }
}

function toUrl(img: Rgba): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0)
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(URL.createObjectURL(blob!)), 'image/png'))
}

interface Layers {
  base: string
  pendulums: string[]
  regions: Record<string, string>
  grain: string
}

/**
 * Builds every layer from Heidi's one file. Until it finishes — or if it never
 * does — the drawing shows as-is, so nothing here is load-bearing for the nav.
 */
function useTreeLayers(): Layers | null {
  const [layers, setLayers] = useState<Layers | null>(null)

  useEffect(() => {
    let cancelled = false
    let urls: string[] = []

    ;(async () => {
      const image = new Image()
      image.src = SRC
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = ART.width
      canvas.height = ART.height
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(image, 0, 0)
      const { data } = ctx.getImageData(0, 0, ART.width, ART.height)
      const art: Rgba = { data, width: ART.width, height: ART.height }

      recolourLines(art, OUTLINE)

      const regions: Record<string, string> = {}
      for (const perch of PERCHES) {
        const isLine = 'rect' in perch.region
        const mask =
          'rect' in perch.region
            ? lineMask(art, perch.region.rect)
            : dilate(floodMask(art, perch.region.seeds), ART.width, 1)
        const sprite = extractMasked(art, mask)
        // A line has no fill to brighten, so it turns brand orange instead.
        if (isLine) {
          for (let i = 0; i < sprite.data.length; i += 4) {
            if (sprite.data[i + 3]) sprite.data.set([0xf2, 0x6a, 0x1b], i)
          }
        }
        regions[perch.href] = await toUrl(sprite)
      }

      const pendulums: string[] = []
      for (const { rect } of PENDULUMS) {
        pendulums.push(await toUrl(cropRect(art, rect)))
        clearRect(art, rect)
      }

      const base = await toUrl(art)
      urls = [base, ...pendulums, ...Object.values(regions)]
      if (cancelled) urls.forEach(URL.revokeObjectURL)
      else setLayers({ base, pendulums, regions, grain: makeGrain() })
    })().catch(() => {
      /* Leave the original drawing up. */
    })

    return () => {
      cancelled = true
      urls.forEach(URL.revokeObjectURL)
    }
  }, [])

  return layers
}

/**
 * Paints one frame in its cat's coat. Her pixels are recoloured, never moved:
 * see lib/treeCatPaint.ts. With a layer fit and a patterned coat, each fill
 * pixel takes its part's colour from the pose's region map, and the pose's
 * inner lines are laid over the fill in the line colour.
 */
async function loadFrame(src: string): Promise<{ canvas: HTMLCanvasElement; frame: ImageData }> {
  const image = new Image()
  image.src = src
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  return { canvas, frame: ctx.getImageData(0, 0, canvas.width, canvas.height) }
}

function applyFit(ctx: CanvasRenderingContext2D, fit: LayerFit) {
  ctx.setTransform(fit.flip ? -fit.scale : fit.scale, 0, 0, fit.scale, fit.x, fit.y)
}

/**
 * The pose's inner lines placed on the frame: tinted, minus any that only
 * divide redrawn parts, and kept inside the frame's own drawing so a line
 * can never land on the page beside the cat.
 */
function innerLinesFor(
  layers: PoseLayers,
  fit: LayerFit,
  colour: string,
  frame: HTMLCanvasElement,
): HTMLCanvasElement {
  let lines = tintLines(layers.inner, colour)
  const parts = PORTRAIT_REGIONS[fit.pose]
  const leftOut = new Set(
    Object.entries(parts)
      .filter(([, part]) => fit.redrawn?.parts.includes(part))
      .map(([id]) => Number(id)),
  )
  if (leftOut.size) {
    const lctx = lines.getContext('2d', { willReadFrequently: true })!
    const px = lctx.getImageData(0, 0, lines.width, lines.height)
    const alpha = new Uint8Array(lines.width * lines.height)
    const ids = new Uint8Array(alpha.length)
    for (let p = 0; p < alpha.length; p++) {
      alpha[p] = px.data[p * 4 + 3]
      if (layers.regions[p * 4 + 3]) ids[p] = layers.regions[p * 4]
    }
    const keep = keepInnerLines(alpha, ids, leftOut, lines.width, lines.height)
    for (let p = 0; p < alpha.length; p++) if (!keep[p]) px.data[p * 4 + 3] = 0
    lctx.putImageData(px, 0, 0)
  }

  const out = document.createElement('canvas')
  out.width = frame.width
  out.height = frame.height
  const octx = out.getContext('2d')!
  applyFit(octx, fit)
  octx.drawImage(lines, 0, 0)
  octx.setTransform(1, 0, 0, 1, 0, 0)
  octx.globalCompositeOperation = 'destination-in'
  octx.drawImage(frame, 0, 0)
  return out
}

/**
 * `tones` are the line and fill colours read from the whole frame. An
 * in-front piece is passed its frame's tones rather than reading its own: a
 * thin tail is mostly outline, so on its own the outline would look like the
 * fill and the two would swap.
 */
async function paintFrame(
  src: string,
  plan: ReturnType<typeof portraitPlan>,
  fit: LayerFit | undefined,
  tones: { fill: Rgb; line: Rgb },
): Promise<string> {
  const { canvas, frame } = await loadFrame(src)
  const { width, height } = canvas
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const art: Rgba = { data: frame.data, width, height }

  const body = hexToRgb(plan.colours.body)
  let fillAt: (pixel: number) => Rgb = () => body
  const layers = fit && plan.showInner ? await loadLayers(fit.pose) : null

  if (fit && layers) {
    // The region map, nearest-neighbour onto the frame's grid so ids stay exact.
    const map = document.createElement('canvas')
    map.width = width
    map.height = height
    const mctx = map.getContext('2d', { willReadFrequently: true })!
    const regionImg = new ImageData(new Uint8ClampedArray(layers.regions), layers.width, layers.height)
    const source = document.createElement('canvas')
    source.width = layers.width
    source.height = layers.height
    source.getContext('2d')!.putImageData(regionImg, 0, 0)
    mctx.imageSmoothingEnabled = false
    applyFit(mctx, fit)
    mctx.drawImage(source, 0, 0)
    const mapped = mctx.getImageData(0, 0, width, height).data

    const ids = new Uint8Array(width * height)
    const inside = new Uint8Array(width * height)
    for (let p = 0; p < ids.length; p++) {
      if (mapped[p * 4 + 3] > 0) ids[p] = mapped[p * 4]
      if (art.data[p * 4 + 3] > 0) inside[p] = 1
    }
    const filled = fillRegionGaps(ids, inside, width, height)
    const parts = PORTRAIT_REGIONS[fit.pose]
    const byId: Rgb[] = []
    const redrawn = fit.redrawn
    for (const [id, part] of Object.entries(parts)) {
      const as = redrawn?.parts.includes(part) ? redrawn.as : part
      byId[Number(id)] = hexToRgb(plan.colours[as])
    }
    fillAt = p => byId[filled[p]] ?? body
  }

  recolourFrame(art, tones, hexToRgb(plan.line), fillAt)
  ctx.putImageData(frame, 0, 0)

  if (fit && layers) {
    // The frame canvas still has the drawing's own alpha: recolouring never
    // touches alpha, so it is the mask for where lines may go.
    ctx.drawImage(innerLinesFor(layers, fit, plan.line, canvas), 0, 0)
  }

  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Could not export tree cat')
  return URL.createObjectURL(blob)
}

/**
 * Every tree cat frame painted in its example cat's coat, by file path. Until
 * they are ready — or if painting fails — the drawings show as exported, so
 * nothing here is load-bearing for the nav.
 */
function useTreeCatFrames(): Record<string, string> | null {
  const [frames, setFrames] = useState<Record<string, string> | null>(null)

  useEffect(() => {
    let cancelled = false
    let urls: string[] = []

    ;(async () => {
      const byName = new Map(buildExampleHousehold(todayKey()).cats.map(c => [c.name, c]))
      const jobs: Promise<[string, string]>[] = []
      for (const cat of CATS) {
        const data = byName.get(cat.name)
        if (!data) continue
        const plan = portraitPlan(data)
        for (const hover of [false, true]) {
          const fit = hover ? cat.layers?.hover : cat.layers?.rest
          const whole = frameFile(cat, hover, 'whole')
          const { frame } = await loadFrame(whole)
          const tones = frameTones({ data: frame.data, width: frame.width, height: frame.height })
          for (const part of ['whole', ...(cat.inFront ?? [])] as Part[]) {
            const src = frameFile(cat, hover, part)
            // In-front pieces share their frame's canvas, so the same fit holds.
            jobs.push(paintFrame(src, plan, fit, tones).then(url => [src, url]))
          }
        }
      }
      const painted = await Promise.all(jobs)
      urls = painted.map(([, url]) => url)
      if (cancelled) urls.forEach(URL.revokeObjectURL)
      else setFrames(Object.fromEntries(painted))
    })().catch(() => {
      /* Leave the drawings as exported. */
    })

    return () => {
      cancelled = true
      urls.forEach(URL.revokeObjectURL)
    }
  }, [])

  return frames
}

export default function CatTree() {
  const [hovered, setHovered] = useState<string | null>(null)
  const layers = useTreeLayers()
  const frames = useTreeCatFrames()

  /* Both poses are always in the page and swap by opacity, so hovering never
     waits on a download. */
  const renderCat = (cat: CatDef, part: Part = 'whole') => {
    const on = hovered === cat.href
    const src = (hover: boolean) => {
      const file = frameFile(cat, hover, part)
      return frames?.[file] ?? file
    }
    return (
      <span key={`${cat.name}-${part}`} aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src(false)}
          alt=""
          draggable={false}
          className="select-none pointer-events-none"
          style={{ ...boxStyle(cat.rect), opacity: on ? 0 : 1 }}
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src(true)}
          alt=""
          draggable={false}
          className="select-none pointer-events-none"
          style={{ ...boxStyle(cat.hoverRect), opacity: on ? 1 : 0 }}
        />
      </span>
    )
  }

  const hoverProps = (href: string) => ({
    onMouseEnter: () => setHovered(href),
    onMouseLeave: () => setHovered(null),
    onFocus: () => setHovered(href),
    onBlur: () => setHovered(null),
  })

  return (
    <div className="flex justify-center md:px-[170px]">
      {/* The drawing keeps its aspect ratio and every layer is inset:0 against
          it, so labels, glows and swinging toys hold their spots at every size. */}
      <div className="relative w-full max-w-[340px] md:w-[360px] md:max-w-none xl:w-[420px]" style={{ aspectRatio: `${ART.width} / ${ART.height}` }}>

        {/* A soft contact shadow, so the tree stands on something. */}
        <div
          aria-hidden
          style={{
            ...boxStyle({ x: 122, y: 1150, w: 620, h: 60 }),
            background: 'radial-gradient(closest-side, rgba(74,53,39,0.30), rgba(74,53,39,0))',
          }}
        />

        {/* Halos behind each perch, shown while its label is hovered. The blur
            sits on a wrapper because filters run before masks: on the same
            element the mask would cut the blur straight back off. */}
        {layers &&
          PERCHES.map(({ href }) => (
            <div
              key={href}
              aria-hidden
              className="absolute inset-0 transition-opacity duration-300"
              style={{ filter: 'blur(9px)', opacity: hovered === href ? 0.7 : 0 }}
            >
              <div
                className="absolute inset-0"
                style={{
                  background: '#F26A1B',
                  maskImage: `url(${layers.regions[href]})`,
                  WebkitMaskImage: `url(${layers.regions[href]})`,
                  maskSize: '100% 100%',
                  WebkitMaskSize: '100% 100%',
                }}
              />
            </div>
          ))}

        {CATS.filter(cat => cat.inFront).map(cat => renderCat(cat))}

        <img
          src={layers?.base ?? SRC}
          alt="A hand-drawn cat tree"
          draggable={false}
          className="absolute inset-0 h-full w-full select-none"
        />

        {layers &&
          PENDULUMS.map(({ rect, pivot, className }, i) => (
            <img
              key={i}
              src={layers.pendulums[i]}
              alt=""
              aria-hidden
              draggable={false}
              className={`select-none ${className} ${i === 0 && hovered === '/shopping' ? 'cat-tree-swat' : ''}`}
              style={{
                ...boxStyle(rect),
                transformOrigin: `${pct(pivot.x - rect.x, rect.w)} ${pct(pivot.y - rect.y, rect.h)}`,
              }}
            />
          ))}

        {/* The hovered perch's own pixels, brightened. */}
        {layers &&
          PERCHES.map(({ href }) => (
            <img
              key={href}
              src={layers.regions[href]}
              alt=""
              aria-hidden
              draggable={false}
              className="absolute inset-0 h-full w-full select-none transition-opacity duration-300"
              style={{ opacity: hovered === href ? 1 : 0, filter: 'brightness(1.1) saturate(1.15)' }}
            />
          ))}

        {/* The cats, in front of the tree and its toys — except those that
            lie in their perch, drawn before the tree above. */}
        {CATS.filter(cat => !cat.inFront).map(cat => renderCat(cat))}
        {CATS.flatMap(cat => (cat.inFront ?? []).map(part => renderCat(cat, part)))}

        {layers && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `url(${layers.grain})`,
              backgroundSize: '160px 160px',
              mixBlendMode: 'multiply',
              maskImage: `url(${SRC})`,
              WebkitMaskImage: `url(${SRC})`,
              maskSize: '100% 100%',
              WebkitMaskSize: '100% 100%',
            }}
          />
        )}

        {/* ─── Callouts, md and up ─────────────────────────────────────── */}
        <svg
          aria-hidden
          className="pointer-events-none absolute inset-0 hidden h-full w-full overflow-visible md:block"
          viewBox={`0 0 ${ART.width} ${ART.height}`}
          preserveAspectRatio="none"
        >
          {PERCHES.map(({ href, side, dot }) => {
            const on = hovered === href
            const end = side === 'left' ? -CALLOUT_GAP + 8 : ART.width + CALLOUT_GAP - 8
            return (
              <g key={href} className="transition-colors duration-200" style={{ color: on ? '#F26A1B' : '#4A3527' }}>
                <line
                  x1={dot.x} y1={dot.y} x2={end} y2={dot.y}
                  stroke="currentColor"
                  strokeWidth={on ? 1.75 : 1.1}
                  strokeOpacity={on ? 1 : 0.55}
                  vectorEffect="non-scaling-stroke"
                />
                <circle cx={dot.x} cy={dot.y} r={on ? 9 : 7} fill="currentColor" stroke="#FFFBF6" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
              </g>
            )
          })}
        </svg>

        <nav aria-label="Main sections" className="hidden md:block">
          {PERCHES.map(({ href, label, blurb, side, dot }) => {
            const on = hovered === href
            const offset = `${100 + (CALLOUT_GAP / ART.width) * 100}%`
            return (
              <Link
                key={href}
                href={href}
                {...hoverProps(href)}
                className={`group absolute block -translate-y-1/2 whitespace-nowrap rounded-xl px-1 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40 ${side === 'left' ? 'text-right' : 'text-left'}`}
                style={{ top: pct(dot.y, ART.height), [side === 'left' ? 'right' : 'left']: offset }}
              >
                <span className={`block font-display text-[17px] font-semibold leading-tight transition-colors ${on ? 'text-brand-orange' : 'text-brand-charcoal'}`}>
                  {label}
                </span>
                <span className="block text-[12.5px] leading-snug text-brand-brown/80">{blurb}</span>
              </Link>
            )
          })}
        </nav>

        {/* ─── On-perch pills, below md ─────────────────────────────────── */}
        <nav aria-label="Main sections" className="absolute inset-0 md:hidden">
          {PERCHES.map(({ href, label, spot, lines }) => {
            const isHovered = hovered === href
            const { x, y } = SPOTS[spot]
            return (
              <Link
                key={href}
                href={href}
                {...hoverProps(href)}
                /* The pill is about 30px tall, a touch small for a thumb. An
                   invisible ::before stretches the tap target to ~42px without
                   making the pill itself any bigger on the drawing. Focus uses
                   an outline, not a ring: the inline boxShadow below would
                   override a ring's box-shadow. Focus also flips the pill to
                   its hover colours via hoverProps. */
                className="before:absolute before:-inset-x-1 before:-inset-y-1.5 before:content-[''] focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-brown"
                style={{
                  position:      'absolute',
                  left:          pct(x, ART.width),
                  top:           pct(y, ART.height),
                  transform:     `translate(-50%, calc(-50% + ${(lines * LINE).toFixed(2)}em))`,
                  display:       'inline-block',
                  /* Translucent so the drawing reads through a pill that is
                     wider than the perch it sits on — the labels vary in
                     length and the artwork's spots do not. Blurred behind, or
                     the linework crossing underneath makes the text noisy.
                     Brown text reads at 5:1 on it; hover flips to full brand
                     orange so the one being pointed at is unambiguous. */
                  background:    isHovered ? '#F26A1B' : 'rgba(228,154,96,0.94)',
                  backdropFilter: 'blur(2px)',
                  WebkitBackdropFilter: 'blur(2px)',
                  color:         isHovered ? '#FFFBF6' : '#4A3527',
                  fontSize:      12,
                  fontWeight:    600,
                  padding:       '5px 11px',
                  borderRadius:  999,
                  letterSpacing: '.02em',
                  whiteSpace:    'nowrap',
                  border:        isHovered ? '1px solid rgba(255,251,246,0.55)' : '1px solid rgba(107,74,52,0.28)',
                  boxShadow:     isHovered
                    ? '0 4px 12px -2px rgba(43,38,34,0.35)'
                    : '0 1px 4px -1px rgba(43,38,34,0.22)',
                  transition:    'background 0.18s ease, color 0.18s ease, box-shadow 0.18s ease',
                  cursor:        'pointer',
                }}
              >
                {label}
              </Link>
            )
          })}
        </nav>
      </div>
    </div>
  )
}
