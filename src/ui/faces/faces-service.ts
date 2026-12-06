// Hide Faces' boxes for one image in Preview: the ones stored on its batch record, or one scan whose
// result is stored there, so an image is scanned once however many encodes follow. The run does not
// scan separately: its encode detects and returns the boxes (`OutputJobResult.faces`), which
// `storeFaces` keeps.

import { toRaw } from 'vue'
import type { ImageId, NormalisedRect } from '@/domain/types'
import type { WorkerPool } from '@/pipeline/pool'
import type { JobToken } from '@/pipeline/protocol'
import { useBatchStore } from '@/stores/batch'

interface Scan {
  token: JobToken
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

  const handle = pool.run({ kind: 'detect-faces', imageId, source })
  const done = handle.done
    .then((outcome) => {
      if (outcome.outcome !== 'completed' || outcome.result.kind !== 'faces') return null
      storeFaces(imageId, outcome.result.boxes)
      return outcome.result.boxes
    })
    .finally(() => scans.delete(imageId))

  scans.set(imageId, { token: handle.token, done })
  return done
}

/**
 * Drops every scan still waiting for a worker, except `keep`'s. Scans are never superseded, so
 * without this, stepping through images in Preview would queue a scan per image passed and the one
 * on screen would wait behind all of them. A scan already running is left to finish and store.
 */
export function dropQueuedScans(pool: WorkerPool, keep: ImageId): void {
  for (const [imageId, scan] of scans) {
    if (imageId !== keep) pool.dropIfQueued(scan.token)
  }
}

/** Scans in flight, for tests. */
export function pendingFaceScans(): number {
  return scans.size
}
