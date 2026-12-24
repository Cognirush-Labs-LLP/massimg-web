import { describe, expect, it } from 'vitest'
import { cleanDecimal, foldDigits, parseDecimal } from './numberInput'

describe('parseDecimal', () => {
  it.each([
    // typed, with "." as the language's own mark, with "," as its own mark
    ['500', 500, 500],
    ['0,5', 0.5, 0.5],
    ['0.5', 0.5, 0.5],
    ['66,66', 66.66, 66.66],
    ['1.5', 1.5, 1.5],
    ['1,500', 1500, 1.5],
    ['1.500', 1.5, 1500],
    ['0,125', 0.125, 0.125],
    ['0.125', 0.125, 0.125],
    ['1234,567', 1234.567, 1234.567],
    ['1.234,5', 1234.5, 1234.5],
    ['1,234.5', 1234.5, 1234.5],
    ['1.234.567,8', 1234567.8, 1234567.8],
    ['1,234,567', 1234567, 1.234567],
    ['1 234,5', 1234.5, 1234.5],
    ['５００', 500, 500],
    ['１。５', 1.5, 1.5],
    ['１、５', 1.5, 1.5],
    ['1.', 1, 1],
    [',5', 0.5, 0.5],
  ])('reads %s', (typed, withPeriod, withComma) => {
    expect(parseDecimal(typed, '.')).toBe(withPeriod)
    expect(parseDecimal(typed, ',')).toBe(withComma)
  })

  it.each(['', '.', ',', 'abc'])('reads "%s", which holds no number, as 0', (typed) => {
    expect(parseDecimal(typed, '.')).toBe(0)
  })
})

describe('cleanDecimal', () => {
  it('keeps a number that is still being typed', () => {
    expect(cleanDecimal('1.', '.')).toBe('1.')
    expect(cleanDecimal('1,', '.')).toBe('1,')
    expect(cleanDecimal('1.50', '.')).toBe('1.50')
  })

  it("removes other characters and repeats of the language's own mark", () => {
    expect(cleanDecimal('-1.2.3 MB', '.')).toBe('1.23')
    expect(cleanDecimal('1,2,3', ',')).toBe('1,23')
  })
})

describe('foldDigits', () => {
  it('turns full-width digits into ordinary ones', () => {
    expect(foldDigits('１９２０')).toBe('1920')
  })
})
