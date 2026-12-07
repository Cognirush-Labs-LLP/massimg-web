import { describe, expect, it } from 'vitest'
import {
  ELLIPSE_SCALE,
  MASK_ENLARGE,
  applyFaceMask,
  boxForMaskBounds,
  maskBoundsOf,
  toMaskBoxes,
  type MaskablePixels,
} from './mask'

/** Deterministic noise, so a blur has something to remove. */
function noise(width: number, height: number, alpha = 255): MaskablePixels {
  const pixels = new Uint8Array(width * height * 4)
  let seed = 12345
  for (let index = 0; index < pixels.length; index += 4) {
    for (let channel = 0; channel < 3; channel++) {
      seed = (seed * 1103515245 + 12345) >>> 0
      pixels[index + channel] = seed >>> 24
    }
    pixels[index + 3] = alpha
  }
  return { pixels, width, height }
}

function pixel(image: MaskablePixels, x: number, y: number): number[] {
  const at = (y * image.width + x) * 4
  return Array.from(image.pixels.subarray(at, at + 4))
}

/** Variance of the red channel over a square around (cx, cy). */
function variance(image: MaskablePixels, cx: number, cy: number, half: number): number {
  const values: number[] = []
  for (let y = cy - half; y < cy + half; y++) {
    for (let x = cx - half; x < cx + half; x++) values.push(pixel(image, x, y)[0]!)
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length
  return values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length
}

describe('toMaskBoxes', () => {
  it(`grows each box by ${MASK_ENLARGE * 100}% about its center and normalizes it`, () => {
    const [box] = toMaskBoxes(
      [{ x: 100, y: 50, width: 100, height: 200, score: 90, landmarks: [] }],
      1000,
      500,
    )
    expect(box!.x).toBeCloseTo(0.095)
    expect(box!.y).toBeCloseTo(0.08)
    expect(box!.width).toBeCloseTo(0.11)
    expect(box!.height).toBeCloseTo(0.44)
  })

  it('keeps a box that runs past the edge unclamped, so its ellipse still covers the cut-off face', () => {
    const [box] = toMaskBoxes(
      [{ x: -20, y: 0, width: 100, height: 100, score: 90, landmarks: [] }],
      200,
      200,
    )
    expect(box!.x).toBeLessThan(0)
  })
})

describe('applyFaceMask: blur', () => {
  it('blurs inside the ellipse and leaves everything outside the box untouched', () => {
    const image = noise(200, 200)
    const before = noise(200, 200)
    applyFaceMask(image, [{ x: 0.25, y: 0.25, width: 0.5, height: 0.5 }], 'blur')

    expect(variance(image, 100, 100, 10)).toBeLessThan(variance(before, 100, 100, 10) * 0.05)
    for (const [x, y] of [
      [10, 10],
      [49, 100],
      [151, 100],
      [100, 190],
    ] as const) {
      expect(pixel(image, x, y)).toEqual(pixel(before, x, y))
    }
    // A box corner lies outside its ellipse.
    expect(pixel(image, 51, 51)).toEqual(pixel(before, 51, 51))
  })

  it('blurs a small face as thoroughly as a large one', () => {
    const before = noise(400, 400)
    const small = noise(400, 400)
    const large = noise(400, 400)
    applyFaceMask(small, [{ x: 0.475, y: 0.475, width: 0.05, height: 0.05 }], 'blur')
    applyFaceMask(large, [{ x: 0.25, y: 0.25, width: 0.5, height: 0.5 }], 'blur')

    const original = variance(before, 200, 200, 4)
    expect(variance(small, 200, 200, 4)).toBeLessThan(original * 0.05)
    expect(variance(large, 200, 200, 4)).toBeLessThan(original * 0.05)
  })

  it('masks the visible part of a face cut off by the frame', () => {
    const image = noise(100, 100)
    const before = noise(100, 100)
    applyFaceMask(image, [{ x: -0.2, y: 0.3, width: 0.4, height: 0.4 }], 'blur')

    expect(pixel(image, 0, 50)).not.toEqual(pixel(before, 0, 50))
    expect(pixel(image, 30, 50)).toEqual(pixel(before, 30, 50))
  })

  it('ignores a box entirely outside the image', () => {
    const image = noise(50, 50)
    applyFaceMask(image, [{ x: 1.2, y: 0, width: 0.3, height: 0.3 }], 'blur')
    expect(image.pixels).toEqual(noise(50, 50).pixels)
  })

  it(`blurs and draws the same ellipse, ${Math.round((1 - ELLIPSE_SCALE) * 100)}% smaller than the box's`, () => {
    const box = [{ x: 0.25, y: 0.25, width: 0.5, height: 0.5 }]
    const before = noise(200, 200)
    for (const style of ['blur', 'smiley'] as const) {
      const image = noise(200, 200)
      applyFaceMask(image, box, style)
      // The box's own ellipse has a 50 px radius, the mask's 45 px.
      expect(pixel(image, 142, 100), `${style} inside`).not.toEqual(pixel(before, 142, 100))
      expect(pixel(image, 147, 100), `${style} outside`).toEqual(pixel(before, 147, 100))
    }
  })

  it('leaves no dark fringe where a face meets transparent pixels', () => {
    const width = 100
    const pixels = new Uint8Array(width * width * 4)
    for (let index = 0; index < pixels.length; index += 4) {
      // Left half transparent black, right half opaque white.
      if ((index / 4) % width >= width / 2) pixels.fill(255, index, index + 4)
    }
    const image = { pixels, width, height: width }
    applyFaceMask(image, [{ x: 0.2, y: 0.2, width: 0.6, height: 0.6 }], 'blur')

    const [red, green, blue, alpha] = pixel(image, 50, 50)
    expect(alpha).toBeGreaterThan(0)
    expect(alpha).toBeLessThan(255)
    for (const channel of [red, green, blue]) expect(channel).toBeGreaterThan(240)
  })
})

describe('applyFaceMask: smiley', () => {
  it('draws an opaque yellow face with dark eyes and leaves the outside untouched', () => {
    const image = noise(200, 200, 0)
    const before = noise(200, 200, 0)
    applyFaceMask(image, [{ x: 0.25, y: 0.25, width: 0.5, height: 0.5 }], 'smiley')

    // Center of the face: neither an eye nor the smile.
    expect(pixel(image, 100, 100)).toEqual([255, 204, 51, 255])
    // The face's radius is 45 px. Center of the viewer's right eye: (0.33, -0.22) in its unit
    // square.
    expect(pixel(image, 115, 90)).toEqual([61, 43, 31, 255])
    // On the smile, straight below the center: v = -0.02 + 0.55.
    expect(pixel(image, 100, 123)).toEqual([61, 43, 31, 255])
    expect(pixel(image, 51, 51)).toEqual(pixel(before, 51, 51))
    expect(pixel(image, 10, 100)).toEqual(pixel(before, 10, 100))
  })
})

describe('maskBoundsOf and boxForMaskBounds', () => {
  it('give the bounds of the ellipse the mask paints, and the box that paints given bounds', () => {
    const box = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 }
    const bounds = maskBoundsOf(box)
    // The mask's ellipse has a 45 px radius about (100, 100) in a 200 px image (see above).
    expect(bounds.x * 200).toBeCloseTo(55)
    expect(bounds.width * 200).toBeCloseTo(90)

    const back = boxForMaskBounds(bounds)
    expect(back.x).toBeCloseTo(box.x)
    expect(back.y).toBeCloseTo(box.y)
    expect(back.width).toBeCloseTo(box.width)
    expect(back.height).toBeCloseTo(box.height)
  })
})
