import { afterEach, describe, expect, it, vi } from 'vitest'
import { pickFiles } from './picker'

const device = vi.hoisted(() => ({ mobile: false }))
vi.mock('./device', () => ({ detectMobile: () => device.mobile }))

function openedInput(): HTMLInputElement {
  void pickFiles()
  const inputs = document.querySelectorAll<HTMLInputElement>('input[type=file]')
  expect(inputs).toHaveLength(1)
  return inputs[0]!
}

// `accept` is only a hint to the native picker: classify() still inspects bytes downstream (R-I23).
describe('pickFiles', () => {
  afterEach(() => {
    device.mobile = false
    document.body.replaceChildren()
  })

  it('opens a hidden multiple file input for images, never a camera shortcut', () => {
    const input = openedInput()
    expect(input.accept.split(',')).toContain('image/*')
    expect(input.multiple).toBe(true)
    expect(input.hasAttribute('capture')).toBe(false)
  })

  it('also names the camera RAW extensions on a desktop', () => {
    const accepted = openedInput().accept.split(',')
    expect(accepted).toEqual(expect.arrayContaining(['.cr2', '.nef', '.arw', '.dng', '.raf']))
  })

  it('asks for images only on a phone, which keeps its photo picker', () => {
    device.mobile = true
    expect(openedInput().accept).toBe('image/*')
  })
})
