// Hide Faces' boxes for one image in Preview: the ones stored on its batch record, or one scan whose
// result is stored there, so an image is scanned once however many encodes follow. The run does not
// scan separately: its encode detects and returns the boxes (`OutputJobResult.faces`), which
// `storeFaces` keeps.
//
// A scan is split by orientation across the pool's workers, which sit idle while Preview waits for
// it, and merged here. The merge sees the same detections in the same order as a single worker's
// `detectFaces`, so the boxes are identical.

import { toRaw } from 'vue'
import type { ImageId, NormalisedRect } from '@/domain/types'
import type { WorkerPool } from '@/pipeline/pool'
import type { FaceCandidatesResult, JobToken } from '@/pipeline/protocol'
import { ROTATIONS, mergeCandidates, type Rotation } from '@/pipeline/stages/faces-plan'
import { toMaskBoxes } from '@/pipeline/stages/mask'
import { useBatchStore } from '@/stores/batch'

interface Scan {
  tokens: JobToken[]
  done: Promise<NormalisedRect[] | null>
}

// Only scans in flight; each entry removes itself when it settles, so nothing here outlives a scan.
const scans = new Map<ImageId, Scan>()

/** Stores boxes on the image unless it already has some (or has left the batch). */
export function storeFaces(imageId: ImageId, faces: NormalisedRect[]): void {
  const batch = useBatchStore()
  if (batch.images.find((image) => image.id === imageId)?.faces === undefined) {
    batch.updateImage(imageId, { faces })
  }
}

/** `ROTATIONS` in up to `parts` consecutive runs, so concatenating their results keeps its order. */
export function splitRotations(parts: number): Rotation[][] {
  const count = Math.max(1, Math.min(parts, ROTATIONS.length))
  return Array.from({ length: count }, (_, index) =>
    ROTATIONS.slice(
      Math.floor((index * ROTATIONS.length) / count),
      Math.floor(((index + 1) * ROTATIONS.length) / count),
    ),
  )
}

/**
 * `null` when the scan did not complete (dropped, cancelled, or the source failed to decode).
 * Nothing is stored then, so the next call scans again; an encode sent without boxes detects in the
 * worker itself, so a missing scan never means an unmasked face.
 */
export function ensureFaces(
  imageId: ImageId,
  source: Uint8Array,
  pool: WorkerPool,
): Promise<NormalisedRect[] | null> {
  const stored = useBatchStore().images.find((image) => image.id === imageId)?.faces
  if (stored !== undefined) return Promise.resolve(toRaw(stored))

  const pending = scans.get(imageId)
  if (pending) return pending.done

  const handles = splitRotations(pool.size).map((rotations) =>
    pool.run({ kind: 'detect-faces', imageId, source, rotations }),
  )
  const done = Promise.all(handles.map((handle) => handle.done))
    .then((outcomes) => {
      const parts: FaceCandidatesResult[] = []
      for (const outcome of outcomes) {
        if (outcome.outcome !== 'completed' || outcome.result.kind !== 'face-candidates')
          return null
        parts.push(outcome.result)
      }
      const { width, height } = parts[0]!
      const boxes = toMaskBoxes(
        mergeCandidates(parts.flatMap((part) => part.candidates)),
        width,
        height,
      )
      storeFaces(imageId, boxes)
      return boxes
    })
    .finally(() => scans.delete(imageId))

  scans.set(imageId, { tokens: handles.map((handle) => handle.token), done })
  return done
}

/**
 * Drops every scan job still waiting for a worker, except `keep`'s. Scans are never superseded, so
 * without this, stepping through images in Preview would queue scans for each image passed and the
 * one on screen would wait behind all of them. Jobs already running are left to finish; a scan with
 * any job dropped stores nothing, and the image is scanned again if it is shown again.
 */
export function dropQueuedScans(pool: WorkerPool, keep: ImageId): void {
  for (const [imageId, scan] of scans) {
    if (imageId !== keep) for (const token of scan.tokens) pool.dropIfQueued(token)
  }
}

/** Scans in flight, for tests. */
export function pendingFaceScans(): number {
  return scans.size
}
