// Finds faces in decoded RGBA pixels. Runs in a worker or on the main thread: nothing here needs
// the DOM. Which passes run and which detections survive is decided in `faces-plan.ts`.

import { detectRaw, initFaceDetector } from '../codecs/face-detector'
import {
  cropBgr,
  mergeCandidates,
  planTiles,
  planPasses,
  resizeBgr,
  rotateRgbaToBgr,
  toSourceCandidate,
  ROTATIONS,
  type Candidate,
  type FaceBox,
  type PixelBuffer,
  type Rotation,
} from './faces-plan'

export type { FaceBox, Point } from './faces-plan'

export async function detectFaces(image: PixelBuffer): Promise<FaceBox[]> {
  return mergeCandidates(await detectCandidates(image, ROTATIONS))
}

/**
 * Every detection in `rotations`, unmerged, in source pixels. Concatenating the results of calls
 * that split `ROTATIONS` into consecutive runs gives exactly one call's list, in the same order, so
 * `mergeCandidates` keeps the same boxes either way.
 */
export async function detectCandidates(
  image: PixelBuffer,
  rotations: readonly Rotation[],
): Promise<Candidate[]> {
  await initFaceDetector()
  const passes = planPasses(image.width, image.height)
  const candidates: Candidate[] = []

  for (const rotation of rotations) {
    const rotated = rotateRgbaToBgr(image, rotation)
    for (const pass of passes.filter((each) => each.rotation === rotation)) {
      const input = resizeBgr(rotated, pass.width, pass.height)
      for (const tile of planTiles(input.width, input.height)) {
        const part = cropBgr(input, tile)
        for (const detection of await detectRaw(part.data, part.width, part.height)) {
          const placed = { ...detection, x: detection.x + tile.x, y: detection.y + tile.y }
          placed.landmarks = detection.landmarks.map(
            (value, index) => value + (index % 2 === 0 ? tile.x : tile.y),
          )
          candidates.push(toSourceCandidate(placed, pass, image.width, image.height))
        }
      }
    }
  }

  return candidates
}

export { initFaceDetector } from '../codecs/face-detector'
