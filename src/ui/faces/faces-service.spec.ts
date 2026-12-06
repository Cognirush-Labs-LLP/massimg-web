import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { ImageId, PipelineJob } from '@/domain/types'
import { imageRecordFixture } from '@/domain/types.fixtures'
import type { JobOutcome, WorkerPool } from '@/pipeline/pool'
import type { JobToken } from '@/pipeline/protocol'
import { mergeCandidates, type Candidate } from '@/pipeline/stages/faces-plan'
import { toMaskBoxes } from '@/pipeline/stages/mask'
import { useBatchStore } from '@/stores/batch'
import {
  dropQueuedScans,
  ensureFaces,
  pendingFaceScans,
  splitRotations,
  storeFaces,
} from './faces-service'

const imageId = imageRecordFixture.id
const source = new Uint8Array([1, 2, 3])
const SIZE = 200
const face: Candidate = {
  rotation: 0,
  score: 90,
  x: 20,
  y: 40,
  width: 60,
  height: 80,
  landmarks: [],
}
const box = toMaskBoxes([face], SIZE, SIZE)[0]!

let settles: ((outcome: JobOutcome) => void)[]
let jobs: PipelineJob[]
let dropped: JobToken[]

function fakePool(size = 1): WorkerPool {
  return {
    size,
    run: vi.fn((job: PipelineJob) => {
      jobs.push(job)
      const done = new Promise<JobOutcome>((resolve) => settles.push(resolve))
      return { token: jobs.length as JobToken, done }
    }),
    dropIfQueued: vi.fn((token: JobToken) => {
      dropped.push(token)
      settles[token - 1]!({ token, imageId: jobs[token - 1]!.imageId, outcome: 'cancelled' })
      return true
    }),
  } as unknown as WorkerPool
}

function completed(candidates = [face]): JobOutcome {
  return {
    token: 1 as JobToken,
    imageId,
    outcome: 'completed',
    result: { kind: 'face-candidates', candidates, width: SIZE, height: SIZE },
  }
}

beforeEach(() => {
  setActivePinia(createPinia())
  useBatchStore().addImages([{ ...imageRecordFixture }])
  settles = []
  jobs = []
  dropped = []
})

describe('ensureFaces', () => {
  it('scans once, stores the boxes on the image and then reuses them without a job', async () => {
    const pool = fakePool()
    const first = ensureFaces(imageId, source, pool)
    expect(jobs).toEqual([{ kind: 'detect-faces', imageId, source, rotations: [0, 90, 270] }])

    settles[0]!(completed())
    expect(await first).toEqual([box])
    expect(useBatchStore().images[0]!.faces).toEqual([box])

    expect(await ensureFaces(imageId, source, pool)).toEqual([box])
    expect(jobs).toHaveLength(1)
  })

  it('shares one scan between callers that ask while it runs', async () => {
    const pool = fakePool()
    const first = ensureFaces(imageId, source, pool)
    const second = ensureFaces(imageId, source, pool)
    expect(jobs).toHaveLength(1)

    settles[0]!(completed())
    expect(await second).toEqual(await first)
    expect(pendingFaceScans()).toBe(0)
  })

  it('stores nothing when the scan does not complete, so the next call scans again', async () => {
    const pool = fakePool()
    const cancelled = ensureFaces(imageId, source, pool)
    settles[0]!({ token: 1 as JobToken, imageId, outcome: 'cancelled' })

    expect(await cancelled).toBeNull()
    expect(useBatchStore().images[0]!.faces).toBeUndefined()
    expect(pendingFaceScans()).toBe(0)

    const retry = ensureFaces(imageId, source, pool)
    expect(jobs).toHaveLength(2)
    settles[1]!(completed())
    await retry
  })

  it("splits the scan by orientation across the pool's workers and merges the parts", async () => {
    const pool = fakePool(3)
    const scan = ensureFaces(imageId, source, pool)
    expect(jobs.map((job) => (job.kind === 'detect-faces' ? job.rotations : null))).toEqual([
      [0],
      [90],
      [270],
    ])

    // A weak upright box and a stronger rotated one over the same face: the merge keeps the latter.
    const rotated: Candidate = { ...face, rotation: 90, score: 85, x: 25 }
    const weak: Candidate = { ...face, score: 55 }
    settles[2]!(completed([]))
    settles[1]!(completed([rotated]))
    settles[0]!(completed([weak]))

    const expected = toMaskBoxes(mergeCandidates([weak, rotated]), SIZE, SIZE)
    expect(expected).toHaveLength(1)
    expect(await scan).toEqual(expected)
    expect(useBatchStore().images[0]!.faces).toEqual(expected)
  })

  it('merges in orientation order, not the order the parts finish in', async () => {
    const pool = fakePool(3)
    const scan = ensureFaces(imageId, source, pool)

    // Two boxes over the same face with the same score: the merge keeps whichever comes first, so
    // the upright one must win even though its part finishes last.
    const upright: Candidate = { ...face, score: 85 }
    const sideways: Candidate = { ...face, rotation: 90, score: 85, x: 30 }
    settles[1]!(completed([sideways]))
    settles[2]!(completed([]))
    settles[0]!(completed([upright]))

    expect(await scan).toEqual(toMaskBoxes([upright], SIZE, SIZE))
  })

  it('stores nothing when any part of a split scan does not complete', async () => {
    const pool = fakePool(3)
    const scan = ensureFaces(imageId, source, pool)
    settles[0]!(completed())
    settles[1]!({ token: 2 as JobToken, imageId, outcome: 'cancelled' })
    settles[2]!(completed())

    expect(await scan).toBeNull()
    expect(useBatchStore().images[0]!.faces).toBeUndefined()
  })

  it('drops the result quietly when the image left the batch during the scan', async () => {
    const pool = fakePool()
    const scan = ensureFaces(imageId, source, pool)
    useBatchStore().removeImage(imageId)
    settles[0]!(completed())

    expect(await scan).toEqual([box])
    expect(useBatchStore().images.find((image) => image.id === imageId)).toBeUndefined()
  })

  it('remembers that an image has no faces', async () => {
    const pool = fakePool()
    const scan = ensureFaces('other' as ImageId, source, pool)
    settles[0]!(completed([]))
    await scan
    useBatchStore().updateImage(imageId, { faces: [] })

    expect(await ensureFaces(imageId, source, pool)).toEqual([])
    expect(jobs).toHaveLength(1)
  })
})

describe('dropQueuedScans', () => {
  it("drops other images' scans and keeps the one asked for", async () => {
    const pool = fakePool()
    const other = 'other' as ImageId
    const left = ensureFaces(other, source, pool)
    const current = ensureFaces(imageId, source, pool)

    dropQueuedScans(pool, imageId)

    expect(dropped).toEqual([1])
    expect(await left).toBeNull()
    expect(pendingFaceScans()).toBe(1)

    settles[1]!(completed())
    expect(await current).toEqual([box])
    expect(pendingFaceScans()).toBe(0)
  })
})

describe('splitRotations', () => {
  it('splits the orientations into consecutive runs, one per worker, at most one each', () => {
    expect(splitRotations(1)).toEqual([[0, 90, 270]])
    expect(splitRotations(2)).toEqual([[0], [90, 270]])
    expect(splitRotations(3)).toEqual([[0], [90], [270]])
    expect(splitRotations(8)).toEqual([[0], [90], [270]])
  })
})

describe('storeFaces', () => {
  it('stores boxes an encode returned, but never overwrites boxes the image already has', () => {
    storeFaces(imageId, [box])
    storeFaces(imageId, [])

    expect(useBatchStore().images[0]!.faces).toEqual([box])
  })
})
