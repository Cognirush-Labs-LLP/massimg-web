import { afterEach, describe, expect, it } from 'vitest'
import { setLocale, type LocaleCode } from './locale'
import { decimalMark, formatMegapixels, formatSize } from './numbers'

describe('interface numbers', () => {
  afterEach(() => {
    setLocale('en')
  })

  // 'de' is not published; it stands for any language that writes a decimal comma.
  it.each([
    ['en', '12.33 MB', '52.4', '.'],
    ['ja', '12.33 MB', '52.4', '.'],
    ['de', '12,33 MB', '52,4', ','],
  ])('follow the interface language (%s)', (locale, size, megapixels, mark) => {
    setLocale(locale as LocaleCode)

    expect(formatSize(12_334_000)).toBe(size)
    expect(formatMegapixels(52_428_800)).toBe(megapixels)
    expect(decimalMark()).toBe(mark)
  })

  it('round to the requested number of fraction digits', () => {
    expect(formatSize(12_334_000, 1)).toBe('12.3 MB')
  })
})
