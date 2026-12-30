import { describe, expect, it } from 'vitest'
import { runtimeLimits } from '@/config/limits'
import { isSameShape, planRaw } from './raw-plan'

const { desktopCodec, mobileCodec } = runtimeLimits
const photo = { width: 6000, height: 4000 }

describe('planRaw', () => {
  it.each([
    ['slightly smaller', { width: 5984, height: 3992 }],
    ['5% smaller', { width: 5700, height: 3800 }],
    ['5% larger', { width: 6300, height: 4200 }],
  ])('uses a stored preview that is %s', (_name, preview) => {
    expect(planRaw(photo, preview, desktopCodec)).toBe('preview')
  })

  it.each([
    ['is a thumbnail', { width: 160, height: 120 }],
    ['is just over 5% smaller', { width: 5699, height: 3799 }],
    ['is cropped on one side', { width: 6000, height: 3376 }],
    ['lies on its side', { width: 4000, height: 6000 }],
  ])('develops the photo when the preview %s', (_name, preview) => {
    expect(planRaw(photo, preview, desktopCodec)).toBe('develop')
  })

  it('develops a photo that has no preview', () => {
    expect(planRaw(photo, null, desktopCodec)).toBe('develop')
  })

  it('refuses to develop a photo over the budget, which is smaller on a phone', () => {
    const large = { width: 7952, height: 5304 }
    expect(planRaw(large, null, desktopCodec)).toBe('develop')
    expect(planRaw(large, null, mobileCodec)).toBe('too-large')
    expect(planRaw({ width: 9504, height: 6336 }, null, desktopCodec)).toBe('too-large')
  })

  it('holds a full-size preview to the ordinary pixel cap only', () => {
    const large = { width: 9504, height: 6336 }
    expect(planRaw(large, large, desktopCodec)).toBe('preview')
    expect(planRaw(large, large, mobileCodec)).toBe('too-large')
  })
})

describe('isSameShape', () => {
  it('accepts a small preview of the whole photo and refuses a padded one', () => {
    expect(isSameShape({ width: 1616, height: 1080 }, photo)).toBe(true)
    expect(isSameShape({ width: 160, height: 120 }, photo)).toBe(false)
  })
})
