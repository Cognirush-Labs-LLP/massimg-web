// The pure half of face detection: which passes to run, how a detection in a rotated and resized
// pass maps back to the source, and which detections survive. `faces.ts` runs the passes. The
// numbers below were measured on 2026-12-06 (docs/hide-faces.md); changing one changes what gets
// masked.
//
// Coordinates are continuous: a pixel (x, y) covers [x, x + 1) × [y, y + 1). A rotation maps the
// rectangle [0, W] × [0, H] onto [0, H] × [0, W] exactly, so mapping a box's two corners and taking
// their bounds round-trips without an off-by-one.

export type Rotation = 0 | 90 | 270

export interface Point {
  x: number
  y: number
}

/** A detected face in source pixels. May extend past the image edge when the face is cut off. */
export interface FaceBox {
  x: number
  y: number
  width: number
  height: number
  /** 0–100. */
  score: number
  /** Five points in the detector's order: eyes, nose tip, mouth corners. */
  landmarks: Point[]
}

export interface DetectionPass {
  rotation: Rotation
  /** Size of the image handed to the detector, after rotation and resizing. */
  width: number
  height: number
}

export interface PassDetection {
  score: number
  x: number
  y: number
  width: number
  height: number
  /** Flattened (x, y) pairs, as `codecs/face-detector.ts` returns them. */
  landmarks: number[]
}

export interface Candidate extends FaceBox {
  rotation: Rotation
}

/**
 * Long-edge sizes each orientation is detected at. YuNet finds faces of roughly 10–300 px in the
 * image it is given, so one size cannot cover a close-up and a crowd. Without 320, a face that
 * overfills the frame is still found but its box slides off the eyes (tests/fixtures/faces,
 * `close-up.jpg`); the large sizes enlarge small images so their small faces reach the range.
 */
export const PASS_LONG_EDGES = [320, 640, 1280, 1920, 2560] as const

/**
 * The largest upscale the 2026-12-06 measurement covered; beyond it the detector's behavior is
 * unmeasured.
 */
export const MAX_UPSCALE = 4

/**
 * 180° is not run: every 180° detection in the 2026-12-06 measurement was a false hit (hands,
 * captions, bricks) and none was a face. Upside-down photos rely on the EXIF orientation the decoder
 * already applies.
 */
export const ROTATIONS: readonly Rotation[] = [0, 90, 270]

/** Real side faces scored 50–69 upright; raising this loses them. */
export const UPRIGHT_MIN_SCORE = 50

/**
 * A rotated pass scores false hits as high as 86, against 81 for the one real sideways face
 * measured. 80 keeps that face and drops most of the rest; the user removes what remains in Edit.
 */
export const ROTATED_MIN_SCORE = 80

/** Two boxes are the same face when their intersection over union exceeds this… */
export const DUPLICATE_IOU = 0.3
/** …or when the intersection covers more than this share of the smaller box (a box inside a box). */
export const DUPLICATE_COVERAGE = 0.5

export function rotatedSize(width: number, height: number, rotation: Rotation): Point {
  return rotation === 0 ? { x: width, y: height } : { x: height, y: width }
}

export function planPasses(width: number, height: number): DetectionPass[] {
  const passes: DetectionPass[] = []
  for (const rotation of ROTATIONS) {
    const size = rotatedSize(width, height, rotation)
    const longEdge = Math.max(size.x, size.y)
    const targets = PASS_LONG_EDGES.filter((target) => target <= longEdge * MAX_UPSCALE)
    // An image so small that every target is an over-large upscale is still looked at once.
    const edges = targets.length > 0 ? targets : [longEdge]
    for (const target of edges) {
      const scale = target / longEdge
      passes.push({
        rotation,
        width: Math.max(1, Math.round(size.x * scale)),
        height: Math.max(1, Math.round(size.y * scale)),
      })
    }
  }
  return passes
}

/** Maps a point of the rotated image back to the source image (inverse of a clockwise rotation). */
export function unrotatePoint(
  point: Point,
  rotation: Rotation,
  sourceWidth: number,
  sourceHeight: number,
): Point {
  if (rotation === 90) return { x: point.y, y: sourceHeight - point.x }
  if (rotation === 270) return { x: sourceWidth - point.y, y: point.x }
  return point
}

export function toSourceCandidate(
  detection: PassDetection,
  pass: DetectionPass,
  sourceWidth: number,
  sourceHeight: number,
): Candidate {
  const full = rotatedSize(sourceWidth, sourceHeight, pass.rotation)
  const scaleX = full.x / pass.width
  const scaleY = full.y / pass.height
  const toSource = (x: number, y: number): Point =>
    unrotatePoint({ x: x * scaleX, y: y * scaleY }, pass.rotation, sourceWidth, sourceHeight)

  const a = toSource(detection.x, detection.y)
  const b = toSource(detection.x + detection.width, detection.y + detection.height)
  const landmarks: Point[] = []
  for (let index = 0; index + 1 < detection.landmarks.length; index += 2) {
    landmarks.push(toSource(detection.landmarks[index] ?? 0, detection.landmarks[index + 1] ?? 0))
  }

  return {
    rotation: pass.rotation,
    score: detection.score,
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
    landmarks,
  }
}

function intersection(a: FaceBox, b: FaceBox): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return width > 0 && height > 0 ? width * height : 0
}

export function isSameFace(a: FaceBox, b: FaceBox): boolean {
  const shared = intersection(a, b)
  if (shared === 0) return false
  const areaA = a.width * a.height
  const areaB = b.width * b.height
  return (
    shared / (areaA + areaB - shared) > DUPLICATE_IOU ||
    shared / Math.min(areaA, areaB) > DUPLICATE_COVERAGE
  )
}

/**
 * Overlapping boxes keep the higher score, whatever their orientation. Letting upright boxes win
 * outright was tried and lost a sideways face: a weak upright box over part of it (score 50–69)
 * suppressed the rotated pass's box over the whole face (81).
 */
export function mergeCandidates(candidates: readonly Candidate[]): FaceBox[] {
  const eligible = candidates
    .filter((candidate) =>
      candidate.rotation === 0
        ? candidate.score >= UPRIGHT_MIN_SCORE
        : candidate.score >= ROTATED_MIN_SCORE,
    )
    .sort((a, b) => b.score - a.score)

  const kept: FaceBox[] = []
  for (const candidate of eligible) {
    if (kept.some((face) => isSameFace(face, candidate))) continue
    const { x, y, width, height, score, landmarks } = candidate
    kept.push({ x, y, width, height, score, landmarks })
  }
  return kept
}

export interface PixelBuffer {
  data: Uint8Array | Uint8ClampedArray
  width: number
  height: number
}

/** Tightly packed BGR, three bytes per pixel: what the detector reads. */
export interface BgrImage {
  data: Uint8Array
  width: number
  height: number
}

/** RGBA in, tightly packed BGR out, rotated clockwise by `rotation`. */
export function rotateRgbaToBgr(image: PixelBuffer, rotation: Rotation): BgrImage {
  const { data, width, height } = image
  const size = rotatedSize(width, height, rotation)
  const out = new Uint8Array(width * height * 3)
  // Walks the source row by row. A step along a source row moves one pixel right in the output
  // (0°), one row down (90°) or one row up (270°).
  const step = rotation === 0 ? 3 : rotation === 90 ? height * 3 : -height * 3
  for (let y = 0; y < height; y++) {
    let to =
      rotation === 0
        ? y * width * 3
        : rotation === 90
          ? (height - 1 - y) * 3
          : ((width - 1) * height + y) * 3
    let from = y * width * 4
    for (let x = 0; x < width; x++, from += 4, to += step) {
      out[to] = data[from + 2]!
      out[to + 1] = data[from + 1]!
      out[to + 2] = data[from]!
    }
  }
  return { data: out, width: size.x, height: size.y }
}

/**
 * Three-channel resize done here rather than by canvas or ImageMagick, so every engine hands the
 * detector the same pixels: canvas resampling differs between browsers. Area average when
 * shrinking, bilinear when enlarging, matching the 2026-12-06 measurement. The arithmetic must stay
 * exactly as it is (sums, then one division, truncated on store): a rounding change moves the
 * detector's input, and with it which faces are found.
 */
export function resizeBgr(image: BgrImage, width: number, height: number): BgrImage {
  if (width === image.width && height === image.height) return image
  const { data, width: sourceWidth, height: sourceHeight } = image
  const out = new Uint8Array(width * height * 3)
  const ratioX = sourceWidth / width
  const ratioY = sourceHeight / height

  if (ratioX >= 1 && ratioY >= 1) {
    // Each output column's source span, worked out once rather than once per row.
    const spanStart = new Int32Array(width)
    const spanEnd = new Int32Array(width)
    for (let x = 0; x < width; x++) {
      const x0 = Math.floor(x * ratioX)
      spanStart[x] = x0
      spanEnd[x] = Math.min(sourceWidth, Math.max(x0 + 1, Math.floor((x + 1) * ratioX)))
    }
    for (let y = 0; y < height; y++) {
      const y0 = Math.floor(y * ratioY)
      const y1 = Math.min(sourceHeight, Math.max(y0 + 1, Math.floor((y + 1) * ratioY)))
      for (let x = 0, to = y * width * 3; x < width; x++, to += 3) {
        const x0 = spanStart[x]!
        const x1 = spanEnd[x]!
        let b = 0
        let g = 0
        let r = 0
        for (let sy = y0; sy < y1; sy++) {
          const end = (sy * sourceWidth + x1) * 3
          for (let from = (sy * sourceWidth + x0) * 3; from < end; from += 3) {
            b += data[from]!
            g += data[from + 1]!
            r += data[from + 2]!
          }
        }
        const count = (y1 - y0) * (x1 - x0)
        out[to] = b / count
        out[to + 1] = g / count
        out[to + 2] = r / count
      }
    }
    return { data: out, width, height }
  }

  const left = new Int32Array(width)
  const right = new Int32Array(width)
  const weight = new Float64Array(width)
  for (let x = 0; x < width; x++) {
    const fx = Math.min(sourceWidth - 1, Math.max(0, (x + 0.5) * ratioX - 0.5))
    const x0 = Math.floor(fx)
    left[x] = x0 * 3
    right[x] = Math.min(sourceWidth - 1, x0 + 1) * 3
    weight[x] = fx - x0
  }
  // A source row interpolated across, kept while consecutive output rows read it (each is read by
  // up to four when enlarging 4×). The values are computed exactly as they would be per pixel.
  const across = (row: number, into: Float64Array): void => {
    const base = row * sourceWidth * 3
    for (let x = 0, to = 0; x < width; x++, to += 3) {
      const tx = weight[x]!
      const from = base + left[x]!
      const next = base + right[x]!
      for (let channel = 0; channel < 3; channel++) {
        into[to + channel] = data[from + channel]! * (1 - tx) + data[next + channel]! * tx
      }
    }
  }
  let upper = new Float64Array(width * 3)
  let lower = new Float64Array(width * 3)
  let upperRow = -1
  let lowerRow = -1
  for (let y = 0; y < height; y++) {
    const fy = Math.min(sourceHeight - 1, Math.max(0, (y + 0.5) * ratioY - 0.5))
    const y0 = Math.floor(fy)
    const y1 = Math.min(sourceHeight - 1, y0 + 1)
    const ty = fy - y0
    if (y0 !== upperRow) {
      if (y0 === lowerRow) {
        ;[upper, lower] = [lower, upper]
        lowerRow = -1
      } else {
        across(y0, upper)
      }
      upperRow = y0
    }
    if (y1 !== lowerRow) {
      across(y1, lower)
      lowerRow = y1
    }
    const to = y * width * 3
    for (let index = 0; index < width * 3; index++) {
      out[to + index] = upper[index]! * (1 - ty) + lower[index]! * ty
    }
  }
  return { data: out, width, height }
}

/**
 * Tiles keep the detector's memory bounded. Its WebAssembly heap grows to fit the largest image it
 * is given and never shrinks: measured, a 2560 × 3200 pass took 530 MB, a 1024 × 1024 tile 68 MB.
 * Detection time per pixel is the same either way.
 */
export const TILE_SIZE = 1024

/**
 * Wider than the largest face the tiled passes need to find. A face over ~300 px in a pass of
 * 1280 or more is found whole in the 320 or 640 pass instead, so any face that matters lies wholly
 * inside at least one tile. Overlapping finds of the same face are merged by `mergeCandidates`.
 */
export const TILE_OVERLAP = 320

export interface Tile {
  x: number
  y: number
  width: number
  height: number
}

function tileStarts(length: number): number[] {
  if (length <= TILE_SIZE) return [0]
  const step = TILE_SIZE - TILE_OVERLAP
  const starts: number[] = []
  for (let start = 0; start + TILE_SIZE < length; start += step) {
    starts.push(start)
  }
  starts.push(length - TILE_SIZE)
  return starts
}

export function planTiles(width: number, height: number): Tile[] {
  const tiles: Tile[] = []
  for (const y of tileStarts(height)) {
    for (const x of tileStarts(width)) {
      tiles.push({ x, y, width: Math.min(TILE_SIZE, width), height: Math.min(TILE_SIZE, height) })
    }
  }
  return tiles
}

export function cropBgr(image: BgrImage, tile: Tile): BgrImage {
  if (tile.width === image.width && tile.height === image.height) return image
  const out = new Uint8Array(tile.width * tile.height * 3)
  const rowBytes = tile.width * 3
  for (let row = 0; row < tile.height; row++) {
    const from = ((tile.y + row) * image.width + tile.x) * 3
    out.set(image.data.subarray(from, from + rowBytes), row * rowBytes)
  }
  return { data: out, width: tile.width, height: tile.height }
}
