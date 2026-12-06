import { describe, expect, it } from 'vitest'
import {
  MAX_UPSCALE,
  PASS_LONG_EDGES,
  ROTATED_MIN_SCORE,
  TILE_OVERLAP,
  TILE_SIZE,
  UPRIGHT_MIN_SCORE,
  cropBgr,
  mergeCandidates,
  planPasses,
  planTiles,
  resizeBgr,
  rotateRgbaToBgr,
  toSourceCandidate,
  unrotatePoint,
  type Candidate,
  type Rotation,
} from './faces-plan'

function candidate(overrides: Partial<Candidate>): Candidate {
  return { x: 0, y: 0, width: 10, height: 10, score: 90, rotation: 0, landmarks: [], ...overrides }
}

describe('planPasses', () => {
  it('runs every long-edge size in each of the three orientations for a large image', () => {
    const passes = planPasses(4000, 3000)
    expect(passes).toHaveLength(PASS_LONG_EDGES.length * 3)
    expect(passes.filter((pass) => pass.rotation === 0).map((pass) => pass.width)).toEqual([
      ...PASS_LONG_EDGES,
    ])
    expect(passes.find((pass) => pass.rotation === 90 && pass.height === 320)?.width).toBe(240)
    expect(passes.some((pass) => (pass.rotation as number) === 180)).toBe(false)
  })

  it('skips sizes that would upscale more than the cap', () => {
    const longEdge = 400
    const upright = planPasses(longEdge, 200).filter((pass) => pass.rotation === 0)
    expect(upright.map((pass) => pass.width)).toEqual(
      PASS_LONG_EDGES.filter((edge) => edge <= longEdge * MAX_UPSCALE),
    )
  })

  it('still runs one native-size pass per orientation when every size is too large an upscale', () => {
    expect(planPasses(60, 40)).toEqual([
      { rotation: 0, width: 60, height: 40 },
      { rotation: 90, width: 40, height: 60 },
      { rotation: 270, width: 40, height: 60 },
    ])
  })
})

describe('rotation', () => {
  // The invariant the whole rotated path depends on: the pixel rotation and the coordinate mapping
  // agree. Each rotated pixel's centre, mapped back, must land on the source pixel it came from.
  it.each<Rotation>([90, 270])(
    'maps every rotated pixel back to its source pixel at %i°',
    (rotation) => {
      const width = 5
      const height = 3
      const rgba = new Uint8Array(width * height * 4)
      for (let index = 0; index < width * height; index++) {
        rgba[index * 4] = index
      }
      const rotated = rotateRgbaToBgr({ data: rgba, width, height }, rotation)
      expect([rotated.width, rotated.height]).toEqual([height, width])

      for (let v = 0; v < rotated.height; v++) {
        for (let u = 0; u < rotated.width; u++) {
          const source = unrotatePoint({ x: u + 0.5, y: v + 0.5 }, rotation, width, height)
          const sourceIndex = Math.floor(source.y) * width + Math.floor(source.x)
          expect(rotated.data[(v * rotated.width + u) * 3 + 2]).toBe(sourceIndex)
        }
      }
    },
  )

  it('returns a box and its landmarks to source pixels from a scaled 90° pass', () => {
    const face = toSourceCandidate(
      { score: 77, x: 10, y: 20, width: 10, height: 20, landmarks: [15, 30] },
      { rotation: 90, width: 50, height: 100 },
      200,
      100,
    )
    expect(face).toEqual({
      rotation: 90,
      score: 77,
      x: 40,
      y: 60,
      width: 40,
      height: 20,
      landmarks: [{ x: 60, y: 70 }],
    })
  })
})

describe('pixel conversion', () => {
  it('converts RGBA to BGR and drops alpha', () => {
    const bgr = rotateRgbaToBgr({ data: new Uint8Array([1, 2, 3, 255]), width: 1, height: 1 }, 0)
    expect([...bgr.data]).toEqual([3, 2, 1])
  })

  it('averages when shrinking', () => {
    const image = { data: new Uint8Array([0, 0, 0, 100, 100, 100]), width: 2, height: 1 }
    expect([...resizeBgr(image, 1, 1).data]).toEqual([50, 50, 50])
  })

  it('interpolates when enlarging', () => {
    const image = { data: new Uint8Array([0, 0, 0, 100, 100, 100]), width: 2, height: 1 }
    const out = resizeBgr(image, 4, 1)
    expect([out.width, out.height]).toEqual([4, 1])
    expect(out.data[0]).toBe(0)
    expect(out.data[3]).toBe(25)
    expect(out.data[9]).toBe(100)
  })

  // The detector's input decides which faces are found, so any change to these bytes, even one
  // rounding step, is a change in behavior. The checksums were taken from the implementation the
  // 2026-12-06 measurement used. Update them only together with a new measurement.
  describe('output is pinned byte for byte', () => {
    function checksum(bytes: Uint8Array): string {
      let hash = 0x811c9dc5
      for (const byte of bytes) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0
      return hash.toString(16).padStart(8, '0')
    }

    function noise(length: number): Uint8Array {
      const out = new Uint8Array(length)
      let seed = 2026
      for (let index = 0; index < length; index++) {
        seed = (seed * 1103515245 + 12345) >>> 0
        out[index] = seed >>> 24
      }
      return out
    }

    it.each([
      [0, '56380f2e'],
      [90, '3887788e'],
      [270, '27ca20ce'],
    ] as const)('rotating by %i°', (rotation, expected) => {
      const image = { data: noise(23 * 17 * 4), width: 23, height: 17 }
      expect(checksum(rotateRgbaToBgr(image, rotation).data)).toBe(expected)
    })

    // From 23 × 17: shrinking both ways; enlarging both ways (4× wide, so source rows are reused);
    // and each mix of shrinking one axis while enlarging the other.
    it.each([
      [10, 7, 'd5412154'],
      [92, 41, '4b0966ed'],
      [9, 68, 'd41fb5b4'],
      [61, 9, '4ce56fc0'],
      [7, 50, '1bcb0f2d'],
    ])('resizing to %i × %i', (width, height, expected) => {
      const image = { data: noise(23 * 17 * 3), width: 23, height: 17 }
      expect(checksum(resizeBgr(image, width, height).data)).toBe(expected)
    })
  })
})

describe('tiling', () => {
  it('leaves a pass that fits in one tile whole', () => {
    expect(planTiles(TILE_SIZE, 600)).toEqual([{ x: 0, y: 0, width: TILE_SIZE, height: 600 }])
  })

  it('covers a large pass edge to edge, every tile full size and overlapping its neighbour', () => {
    const width = 2560
    const tiles = planTiles(width, 700)
    const starts = tiles.map((tile) => tile.x)
    expect(starts[0]).toBe(0)
    expect(starts.at(-1)).toBe(width - TILE_SIZE)
    for (let index = 1; index < starts.length; index++) {
      expect((starts[index - 1] ?? 0) + TILE_SIZE - (starts[index] ?? 0)).toBeGreaterThanOrEqual(
        TILE_OVERLAP,
      )
    }
    expect(tiles.every((tile) => tile.width === TILE_SIZE && tile.height === 700)).toBe(true)
  })

  it('crops the requested rows and columns', () => {
    const image = {
      data: Uint8Array.from({ length: 4 * 3 * 3 }, (_, index) => index),
      width: 4,
      height: 3,
    }
    const part = cropBgr(image, { x: 1, y: 1, width: 2, height: 2 })
    expect([...part.data]).toEqual([15, 16, 17, 18, 19, 20, 27, 28, 29, 30, 31, 32])
  })
})

describe('mergeCandidates', () => {
  it('applies the upright and rotated score floors', () => {
    const faces = mergeCandidates([
      candidate({ x: 0, score: UPRIGHT_MIN_SCORE }),
      candidate({ x: 100, score: UPRIGHT_MIN_SCORE - 1 }),
      candidate({ x: 200, score: ROTATED_MIN_SCORE, rotation: 90 }),
      candidate({ x: 300, score: ROTATED_MIN_SCORE - 1, rotation: 270 }),
    ])
    expect(faces.map((face) => face.x).sort((a, b) => a - b)).toEqual([0, 200])
  })

  it('keeps the strongest of overlapping boxes, and a box inside a box counts as overlapping', () => {
    const faces = mergeCandidates([
      candidate({ x: 0, score: 60 }),
      candidate({ x: 2, score: 70 }),
      candidate({ x: 50, width: 40, height: 40, score: 65 }),
      candidate({ x: 55, y: 5, width: 8, height: 8, score: 95 }),
    ])
    expect(faces.map((face) => [face.x, face.score])).toEqual([
      [55, 95],
      [2, 70],
    ])
  })

  it('lets a stronger rotated box replace a weaker upright one over the same face', () => {
    const faces = mergeCandidates([
      candidate({ x: 0, score: 55 }),
      candidate({ x: 1, score: 81, rotation: 90 }),
    ])
    expect(faces).toEqual([{ x: 1, y: 0, width: 10, height: 10, score: 81, landmarks: [] }])
  })
})
