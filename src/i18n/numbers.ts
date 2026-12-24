// Numbers as the interface shows them. They follow the interface language, not the browser's: an
// `Intl` call without a locale uses the browser's, which put "12,33 MB" into English sentences.
// Reading the locale during render makes them update with it, as t() does.
import type { DecimalMark } from '@/domain/numberInput'
import { formatUiSize } from '@/domain/sizes'
import { getLocale } from './locale'

export function formatSize(bytes: number, fractionDigits?: number): string {
  return formatUiSize(bytes, getLocale(), fractionDigits)
}

export function formatMegapixels(pixels: number): string {
  return new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(pixels / 1_000_000)
}

export function decimalMark(): DecimalMark {
  const parts = new Intl.NumberFormat(getLocale()).formatToParts(1.5)
  return parts.some(({ type, value }) => type === 'decimal' && value === ',') ? ',' : '.'
}
