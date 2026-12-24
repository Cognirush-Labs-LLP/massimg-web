// Reading numbers a person typed, whatever their keyboard and habits: "1.5", "1,5", "５００".
// What each spelling means, and why, is in docs/culture-specific/README.md.

export type DecimalMark = '.' | ','

/**
 * Full-width digits and marks as ordinary ones. A Japanese or Chinese input method types them, and
 * types 。 and 、 where the other keys give a period and a comma.
 */
export function foldDigits(text: string): string {
  return text.normalize('NFKC').replaceAll('。', '.').replaceAll('、', ',')
}

function otherMark(mark: DecimalMark): DecimalMark {
  return mark === '.' ? ',' : '.'
}

/** What a decimal field shows for `text`: digits and marks only, as typed. */
export function cleanDecimal(text: string, decimalMark: DecimalMark): string {
  const kept = foldDigits(text).replace(/[^\d.,]/g, '')
  if (kept.includes(otherMark(decimalMark))) {
    return kept
  }
  const [whole = '', ...fraction] = kept.split(decimalMark)
  return fraction.length > 0 ? `${whole}${decimalMark}${fraction.join('')}` : whole
}

/**
 * The number `text` stands for, or 0 when it holds none. `decimalMark` is the interface language's
 * own mark. The other one is accepted as a decimal mark too, except where it can only be grouping
 * ("1,234,567") or usually is ("1,500" in English).
 */
export function parseDecimal(text: string, decimalMark: DecimalMark): number {
  const cleaned = cleanDecimal(text, decimalMark)
  const other = otherMark(decimalMark)

  let decimal = decimalMark
  if (cleaned.includes(other)) {
    if (cleaned.includes(decimalMark)) {
      decimal = cleaned.lastIndexOf(other) > cleaned.lastIndexOf(decimalMark) ? other : decimalMark
    } else {
      const isGrouping = cleaned.split(other).length > 2 || /^[1-9]\d{0,2}[.,]\d{3}$/.test(cleaned)
      decimal = isGrouping ? decimalMark : other
    }
  }

  const [whole = '', ...fraction] = cleaned.replaceAll(otherMark(decimal), '').split(decimal)
  const value = Number(`${whole}.${fraction.join('')}`)
  return Number.isFinite(value) ? value : 0
}
