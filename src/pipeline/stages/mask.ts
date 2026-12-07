// Hide Faces' masking: a strong blur or an opaque smiley inside the ellipse that fits each box.
// Pure pixel arithmetic, with no canvas, so every engine produces the same bytes; canvas blur
// filters are missing in some workers and differ between engines where they exist.
//
// Boxes are normalized to the decoded, orientation-corrected image and may extend past its edge
// (a face cut off by the frame). They are never clamped before the ellipse is fitted: the ellipse
// of a clamped box would leave the visible half of a cut-off face uncovered at the edge. Only the
// pixel loops are clamped.

import type { FaceMaskStyle, NormalisedRect } from '@/domain/types'
import type { FaceBox } from './faces-plan'

/** Each box grows by this share of its width and height, about its center. */
export const MASK_ENLARGE = 0.1

/**
 * Blur radius as a share of the box's shorter side. Three box-blur passes of radius r approximate
 * a Gaussian of sigma ≈ r, so a fifth of the face still erases features (eyes sit about 40% of the
 * face apart) at every face size rather than blurring small faces lightly. A quarter was tried
 * first and judged stronger than needed.
 */
export const BLUR_RADIUS_SHARE = 0.2

/**
 * The mask ellipse's radii as a share of the box's, for blur and smiley alike. The enlarged box's
 * full ellipse covered more of the surroundings than the face needs.
 */
export const ELLIPSE_SCALE = 0.9

/** Width in pixels over which the mask's edge fades into the image. */
const FEATHER_PX = 2

export interface MaskablePixels {
  /** RGBA, row-major. Masked in place. */
  pixels: Uint8Array
  width: number
  height: number
}

/** Detector boxes in source pixels → stored mask boxes: enlarged, normalized, not clamped. */
export function toMaskBoxes(
  faces: readonly FaceBox[],
  width: number,
  height: number,
): NormalisedRect[] {
  return faces.map((face) => {
    const grownWidth = face.width * (1 + MASK_ENLARGE)
    const grownHeight = face.height * (1 + MASK_ENLARGE)
    return {
      x: (face.x - (grownWidth - face.width) / 2) / width,
      y: (face.y - (grownHeight - face.height) / 2) / height,
      width: grownWidth / width,
      height: grownHeight / height,
    }
  })
}

/** The bounds of the ellipse `applyFaceMask` paints for `box`: what Edit draws. */
export function maskBoundsOf(box: NormalisedRect): NormalisedRect {
  return scaleAboutCenter(box, ELLIPSE_SCALE)
}

/** The box whose mask ellipse has exactly these bounds: how Edit stores a drawn face. */
export function boxForMaskBounds(bounds: NormalisedRect): NormalisedRect {
  return scaleAboutCenter(bounds, 1 / ELLIPSE_SCALE)
}

function scaleAboutCenter(rect: NormalisedRect, scale: number): NormalisedRect {
  const width = rect.width * scale
  const height = rect.height * scale
  return {
    x: rect.x + (rect.width - width) / 2,
    y: rect.y + (rect.height - height) / 2,
    width,
    height,
  }
}

interface Ellipse {
  cx: number
  cy: number
  rx: number
  ry: number
  /** The box's shorter side in pixels, before `ELLIPSE_SCALE`: what the blur radius scales with. */
  shortSide: number
  /** Pixel bounds of the box inside the image: [x0, x1) × [y0, y1). Empty when x0 >= x1. */
  x0: number
  y0: number
  x1: number
  y1: number
}

function toEllipse(box: NormalisedRect, width: number, height: number): Ellipse {
  const left = box.x * width
  const top = box.y * height
  const boxWidth = box.width * width
  const boxHeight = box.height * height
  return {
    cx: left + boxWidth / 2,
    cy: top + boxHeight / 2,
    rx: (boxWidth / 2) * ELLIPSE_SCALE,
    ry: (boxHeight / 2) * ELLIPSE_SCALE,
    shortSide: Math.min(boxWidth, boxHeight),
    x0: Math.max(0, Math.floor(left)),
    y0: Math.max(0, Math.floor(top)),
    x1: Math.min(width, Math.ceil(left + boxWidth)),
    y1: Math.min(height, Math.ceil(top + boxHeight)),
  }
}

function clamp01(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value
}

/** Coverage of a shape at a pixel from its signed distance (negative inside), both in pixels. */
function coverage(signedDistancePx: number): number {
  return clamp01(0.5 - signedDistancePx / FEATHER_PX)
}

export function applyFaceMask(
  image: MaskablePixels,
  boxes: readonly NormalisedRect[],
  style: FaceMaskStyle,
): void {
  for (const box of boxes) {
    const ellipse = toEllipse(box, image.width, image.height)
    if (ellipse.x0 >= ellipse.x1 || ellipse.y0 >= ellipse.y1) continue
    if (style === 'blur') blurEllipse(image, ellipse)
    else drawSmiley(image, ellipse)
  }
}

// ---------------------------------------------------------------------------------------------
// Blur
// ---------------------------------------------------------------------------------------------

/** One box-blur pass along rows (`horizontal`) or columns, edges repeated, all four channels. */
function boxBlurPass(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number,
  horizontal: boolean,
): Uint8ClampedArray {
  // Bytes rather than floats between passes: a large face's region is several megapixels, and the
  // rounding is invisible under a blur this strong.
  const out = new Uint8ClampedArray(data.length)
  const lines = horizontal ? height : width
  const length = horizontal ? width : height
  const step = horizontal ? 4 : width * 4
  const span = radius * 2 + 1
  for (let line = 0; line < lines; line++) {
    const start = horizontal ? line * width * 4 : line * 4
    for (let channel = 0; channel < 4; channel++) {
      const at = (index: number): number =>
        data[start + Math.min(length - 1, Math.max(0, index)) * step + channel]!
      let sum = 0
      for (let index = -radius; index <= radius; index++) sum += at(index)
      for (let index = 0; index < length; index++) {
        out[start + index * step + channel] = sum / span
        sum += at(index + radius + 1) - at(index - radius)
      }
    }
  }
  return out
}

/** Whether any pixel of an RGBA buffer is less than opaque. */
function hasTranslucency(data: Uint8ClampedArray): boolean {
  for (let index = 3; index < data.length; index += 4) {
    if (data[index]! < 255) return true
  }
  return false
}

/**
 * Multiplies (or divides) color by alpha in place. Blurring straight alpha would average the
 * color of transparent pixels (usually black) into the face and leave a dark fringe.
 */
function premultiply(data: Uint8ClampedArray, inverse: boolean): void {
  for (let index = 0; index < data.length; index += 4) {
    const alpha = data[index + 3]!
    if (alpha === 255) continue
    for (let channel = 0; channel < 3; channel++) {
      data[index + channel] = inverse
        ? alpha === 0
          ? 0
          : (data[index + channel]! * 255) / alpha
        : (data[index + channel]! * alpha) / 255
    }
  }
}

function blurEllipse(image: MaskablePixels, ellipse: Ellipse): void {
  const radius = Math.max(1, Math.round(ellipse.shortSide * BLUR_RADIUS_SHARE))
  // A margin of one radius lets the box's edge blend with its real surroundings; beyond the region,
  // and beyond the image, the edge pixel repeats.
  const margin = radius
  const rx0 = Math.max(0, ellipse.x0 - margin)
  const ry0 = Math.max(0, ellipse.y0 - margin)
  const rx1 = Math.min(image.width, ellipse.x1 + margin)
  const ry1 = Math.min(image.height, ellipse.y1 + margin)
  const regionWidth = rx1 - rx0
  const regionHeight = ry1 - ry0

  let region: Uint8ClampedArray = new Uint8ClampedArray(regionWidth * regionHeight * 4)
  for (let row = 0; row < regionHeight; row++) {
    const from = ((ry0 + row) * image.width + rx0) * 4
    region.set(image.pixels.subarray(from, from + regionWidth * 4), row * regionWidth * 4)
  }
  const translucent = hasTranslucency(region)
  if (translucent) premultiply(region, false)
  for (let pass = 0; pass < 3; pass++) {
    region = boxBlurPass(region, regionWidth, regionHeight, radius, true)
    region = boxBlurPass(region, regionWidth, regionHeight, radius, false)
  }
  if (translucent) premultiply(region, true)

  const scale = Math.min(ellipse.rx, ellipse.ry)
  for (let y = ellipse.y0; y < ellipse.y1; y++) {
    for (let x = ellipse.x0; x < ellipse.x1; x++) {
      const u = (x + 0.5 - ellipse.cx) / ellipse.rx
      const v = (y + 0.5 - ellipse.cy) / ellipse.ry
      const weight = coverage((Math.hypot(u, v) - 1) * scale)
      if (weight === 0) continue
      const target = (y * image.width + x) * 4
      const source = ((y - ry0) * regionWidth + (x - rx0)) * 4
      for (let channel = 0; channel < 4; channel++) {
        const original = image.pixels[target + channel]!
        image.pixels[target + channel] = Math.round(
          original + (region[source + channel]! - original) * weight,
        )
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Smiley
// ---------------------------------------------------------------------------------------------

type Rgb = readonly [number, number, number]

const SMILEY_FACE: Rgb = [255, 204, 51]
const SMILEY_INK: Rgb = [61, 43, 31]

/** All in the unit square of the ellipse: u, v ∈ [-1, 1], v pointing down. */
const OUTLINE = 0.07
const EYE_X = 0.33
const EYE_Y = -0.22
const EYE_RX = 0.11
const EYE_RY = 0.17
const SMILE_CY = -0.02
const SMILE_R = 0.55
const SMILE_FROM = (25 * Math.PI) / 180
const SMILE_TO = (155 * Math.PI) / 180
const SMILE_HALF_WIDTH = 0.05

function ellipseDistance(u: number, v: number, a: number, b: number): number {
  return (Math.hypot(u / a, v / b) - 1) * Math.min(a, b)
}

/** Distance to the smile: an arc of the lower half of a circle, with round ends. */
function smileDistance(u: number, v: number): number {
  const dy = v - SMILE_CY
  const angle = Math.atan2(dy, u)
  if (angle >= SMILE_FROM && angle <= SMILE_TO) {
    return Math.abs(Math.hypot(u, dy) - SMILE_R) - SMILE_HALF_WIDTH
  }
  const end = (theta: number): number =>
    Math.hypot(u - SMILE_R * Math.cos(theta), dy - SMILE_R * Math.sin(theta))
  return Math.min(end(SMILE_FROM), end(SMILE_TO)) - SMILE_HALF_WIDTH
}

function drawSmiley(image: MaskablePixels, ellipse: Ellipse): void {
  // Distances are computed in the unit square and converted to pixels with the shorter radius, so
  // the anti-aliasing stays about one pixel wide however the box is stretched.
  const scale = Math.min(ellipse.rx, ellipse.ry)
  for (let y = ellipse.y0; y < ellipse.y1; y++) {
    for (let x = ellipse.x0; x < ellipse.x1; x++) {
      const u = (x + 0.5 - ellipse.cx) / ellipse.rx
      const v = (y + 0.5 - ellipse.cy) / ellipse.ry
      const disc = Math.hypot(u, v)
      const outer = coverage((disc - 1) * scale)
      if (outer === 0) continue

      const layers: [number, Rgb][] = [
        [outer, SMILEY_INK],
        [coverage((disc - 1 + OUTLINE) * scale), SMILEY_FACE],
        [coverage(ellipseDistance(u - EYE_X, v - EYE_Y, EYE_RX, EYE_RY) * scale), SMILEY_INK],
        [coverage(ellipseDistance(u + EYE_X, v - EYE_Y, EYE_RX, EYE_RY) * scale), SMILEY_INK],
        [coverage(smileDistance(u, v) * scale), SMILEY_INK],
      ]

      const target = (y * image.width + x) * 4
      let red = image.pixels[target]!
      let green = image.pixels[target + 1]!
      let blue = image.pixels[target + 2]!
      for (const [weight, color] of layers) {
        red += (color[0] - red) * weight
        green += (color[1] - green) * weight
        blue += (color[2] - blue) * weight
      }
      const alpha = image.pixels[target + 3]!
      image.pixels[target] = Math.round(red)
      image.pixels[target + 1] = Math.round(green)
      image.pixels[target + 2] = Math.round(blue)
      image.pixels[target + 3] = Math.round(alpha + (255 - alpha) * outer)
    }
  }
}
