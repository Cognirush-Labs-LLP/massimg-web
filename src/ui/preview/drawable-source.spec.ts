import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Format, ImageId } from '@/domain/types'
import { getDrawableSource } from './drawable-source'

const file = new File([Uint8Array.of(1, 2, 3)], 'photo')
const copy = new Blob(['copy'])
const pool = { resume: vi.fn(), run: vi.fn() }
vi.mock('./preview-pool', () => ({ getPreviewPool: () => pool }))
vi.mock('@/platform/source-files', () => ({ getSourceFile: () => Promise.resolve(file) }))

const image = (sourceFormat: Format) => ({ id: 'a' as ImageId, sourceFormat })

describe('getDrawableSource', () => {
  beforeEach(() => {
    pool.resume.mockClear()
    pool.run.mockReset()
  })

  it('gives an ordinary image as it is', async () => {
    await expect(getDrawableSource(image('jpeg'))).resolves.toBe(file)
    expect(pool.run).not.toHaveBeenCalled()
  })

  it.each(['raw', 'tiff'] as const)('asks the worker for a copy of a %s', async (format) => {
    pool.run.mockReturnValue({
      done: Promise.resolve({ outcome: 'completed', result: { kind: 'drawable', blob: copy } }),
    })
    await expect(getDrawableSource(image(format))).resolves.toBe(copy)
    expect(pool.run).toHaveBeenCalledWith({
      kind: 'drawable',
      imageId: 'a',
      source: Uint8Array.of(1, 2, 3),
    })
    // Edit opens after Preview has cancelled the pool.
    expect(pool.resume.mock.invocationCallOrder[0]).toBeLessThan(
      pool.run.mock.invocationCallOrder[0]!,
    )
  })

  it('rejects when no copy could be made', async () => {
    pool.run.mockReturnValue({
      done: Promise.resolve({ outcome: 'failed', reason: { kind: 'too-large' } }),
    })
    await expect(getDrawableSource(image('raw'))).rejects.toThrow()
  })
})
