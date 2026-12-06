import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { ImageId, PipelineJob } from '@/domain/types'
import { imageRecordFixture } from '@/domain/types.fixtures'
import type { JobOutcome, WorkerPool } from '@/pipeline/pool'
import type { JobToken } from '@/pipeline/protocol'
import { useBatchStore } from '@/stores/batch'
import { dropQueuedScans, ensureFaces, pendingFaceScans, storeFaces } from './faces-service'

const imageId = imageRecordFixture.id
const source = new Uint8Array([1, 2, 3])
const box = { x: 0.1, y: 0.2, width: 0.3, height: 0.4 }

let settles: ((outcome: JobOutcome) => void)[]
let jobs: PipelineJob[]
let dropped: JobToken[]

function fakePool(): WorkerPool {
  return {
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

function completed(boxes = [box]): JobOutcome {
  return {
    token: 1 as JobToken,
    imageId,
    outcome: 'completed',
    result: { kind: 'faces', boxes },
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
    expect(jobs).toEqual([{ kind: 'detect-faces', imageId, source }])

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

describe('storeFaces', () => {
  it('stores boxes an encode returned, but never overwrites boxes the image already has', () => {
    storeFaces(imageId, [box])
    storeFaces(imageId, [])

    expect(useBatchStore().images[0]!.faces).toEqual([box])
  })
})
