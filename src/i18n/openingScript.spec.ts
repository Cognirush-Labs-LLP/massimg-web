import { describe, expect, it, vi } from 'vitest'
import { LANGUAGE_STORAGE_KEY, openingScript } from './openingScript'

/** Where the script sends a visitor, or null when it leaves them on the page they opened. */
function openedAt(
  address: string,
  { saved, languages }: { saved?: string | Error; languages?: string[] },
): string | null {
  const { pathname, search, hash } = new URL(address, 'https://example.org')
  const replace = vi.fn<(url: string) => void>()
  const localStorage = {
    getItem: (key: string) => {
      if (saved instanceof Error) throw saved
      return key === LANGUAGE_STORAGE_KEY ? (saved ?? null) : null
    },
  }
  new Function('location', 'localStorage', 'navigator', openingScript())(
    { pathname, search, hash, replace },
    localStorage,
    { languages },
  )
  return replace.mock.calls[0]?.[0] ?? null
}

describe('openingScript', () => {
  it('opens in the first of the browser’s languages that the site has', () => {
    expect(openedAt('/', { languages: ['ja-JP', 'en'] })).toBe('/ja/')
    expect(openedAt('/', { languages: ['da', 'JA'] })).toBe('/ja/')
    expect(openedAt('/', { languages: ['en-GB', 'ja'] })).toBeNull()
    expect(openedAt('/', { languages: ['da', 'sv'] })).toBeNull()
    expect(openedAt('/', {})).toBeNull()
  })

  it('opens Russian in any country, and not for other languages in Cyrillic', () => {
    for (const tag of ['ru', 'ru-RU', 'ru-KZ']) {
      expect(openedAt('/faq', { languages: [tag] }), tag).toBe('/ru/faq')
    }
    for (const tag of ['uk', 'be', 'kk']) {
      expect(openedAt('/faq', { languages: [tag] }), tag).toBeNull()
    }
    expect(openedAt('/', { languages: ['uk', 'ru'] })).toBe('/ru/')
  })

  it('opens French in any country', () => {
    for (const tag of ['fr', 'fr-FR', 'fr-CA', 'fr-BE', 'fr-CH']) {
      expect(openedAt('/faq', { languages: [tag] }), tag).toBe('/fr/faq')
    }
  })

  it('opens German in any country', () => {
    for (const tag of ['de', 'de-DE', 'de-AT', 'de-CH']) {
      expect(openedAt('/faq', { languages: [tag] }), tag).toBe('/de/faq')
    }
  })

  it('opens Brazilian Portuguese in any country, Portugal included', () => {
    for (const tag of ['pt', 'pt-BR', 'pt-PT', 'pt-AO']) {
      expect(openedAt('/faq', { languages: [tag] }), tag).toBe('/pt-BR/faq')
    }
  })

  it('opens the one Spanish version in any country', () => {
    for (const tag of ['es', 'es-ES', 'es-MX', 'es-419', 'es-US']) {
      expect(openedAt('/faq', { languages: [tag] }), tag).toBe('/es/faq')
    }
  })

  it('opens Simplified Chinese for the browsers that ask for it, and not for Traditional', () => {
    for (const tag of ['zh', 'zh-CN', 'zh-SG', 'zh-Hans', 'zh-Hans-CN', 'ZH-cn']) {
      expect(openedAt('/faq', { languages: [tag] }), tag).toBe('/zh-Hans/faq')
    }
    for (const tag of ['zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant', 'zh-Hant-TW']) {
      expect(openedAt('/faq', { languages: [tag] }), tag).toBeNull()
    }
    expect(openedAt('/', { languages: ['zh-TW', 'ja', 'en'] })).toBe('/ja/')
    expect(openedAt('/', { languages: ['zh-TW', 'zh', 'en'] })).toBe('/zh-Hans/')
  })

  it('skips a language tag it cannot read', () => {
    expect(openedAt('/', { languages: ['', 'not a tag', 'ja'] })).toBe('/ja/')
  })

  it('prefers the language chosen before', () => {
    expect(openedAt('/', { saved: 'ja', languages: ['en'] })).toBe('/ja/')
    expect(openedAt('/', { saved: 'en', languages: ['ja'] })).toBeNull()
  })

  it('ignores a saved value the site does not have, and storage it may not read', () => {
    expect(openedAt('/', { saved: 'xx', languages: ['ja'] })).toBe('/ja/')
    expect(openedAt('/', { saved: new Error('blocked'), languages: ['ja'] })).toBe('/ja/')
  })

  it('keeps the page, query and fragment', () => {
    expect(openedAt('/faq?a=1#b', { languages: ['ja'] })).toBe('/ja/faq?a=1#b')
  })

  it('leaves an address that names its language alone', () => {
    expect(openedAt('/ja/faq', { saved: 'en', languages: ['en'] })).toBeNull()
    expect(openedAt('/ja/', { languages: ['ja'] })).toBeNull()
    expect(openedAt('/zh-Hans/faq', { languages: ['ja'] })).toBeNull()
    expect(openedAt('/japan', { languages: ['ja'] })).toBe('/ja/japan')
  })
})
