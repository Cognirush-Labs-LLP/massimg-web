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
  type Candidate,
  type FaceBox,
  type PixelBuffer,
} from './faces-plan'

export type { FaceBox, Point } from './faces-plan'

export async function detectFaces(image: PixelBuffer): Promise<FaceBox[]> {
  await initFaceDetector()
  const passes = planPasses(image.width, image.height)
  const candidates: Candidate[] = []

  for (const rotation of new Set(passes.map((pass) => pass.rotation))) {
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

  return mergeCandidates(candidates)
}

export { initFaceDetector } from '../codecs/face-detector'
