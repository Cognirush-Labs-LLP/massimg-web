import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createHead, renderDOMHead } from '@unhead/vue/client'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/app/App.vue'
import { routes } from '@/app/router'
import { siteBaseUrl, supportedLocales } from '@/config/site'
import { getLocale, setLocale } from './locale'
import {
  followRouteLocale,
  keepLocaleOnBack,
  localeFromPath,
  localizedRouteName,
  pathInLocale,
  switchLocale,
} from './localePaths'
import { LANGUAGE_STORAGE_KEY } from './openingScript'
import enMessages from './en/messages.json'

// Publishes the test-only 'pseudo' locale too, so that these tests do not depend on which languages
// ship. It is right-to-left and has no pages of its own, and its text is English wrapped in direction
// marks, so it is never equal to the English text.
vi.mock('@/config/site', async (importOriginal) => {
  const site = await importOriginal<typeof import('@/config/site')>()
  return {
    ...site,
    supportedLocales: [...site.supportedLocales, { code: 'pseudo', label: 'Pseudo' }],
  }
})

// Same rationale as App.spec.ts.
vi.mock('@/pipeline/codecs/loader', () => ({
  scheduleImageMagickPreload: vi.fn(),
}))

const PSEUDO = 'pseudo' as Parameters<typeof pathInLocale>[1]

afterEach(() => {
  setLocale('en')
  document.head.innerHTML = ''
  localStorage.clear()
  vi.restoreAllMocks()
})

async function mountAt(path: string) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: true,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const router = createRouter({ history: createMemoryHistory(), routes })
  followRouteLocale(router)
  keepLocaleOnBack(router)
  await router.push(path)

  const head = createHead()
  const wrapper = mount(App, { global: { plugins: [router, createPinia(), head] } })
  await renderDOMHead(head)
  return { wrapper, router }
}

const hrefs = (selector: string) =>
  [...document.head.querySelectorAll(selector)].map((link) => link.getAttribute('href'))

describe('locale paths', () => {
  it('reads the locale from the first path segment only', () => {
    expect(localeFromPath('/')).toBe('en')
    expect(localeFromPath('/faq')).toBe('en')
    expect(localeFromPath('/pseudo')).toBe('pseudo')
    expect(localeFromPath('/pseudo/faq')).toBe('pseudo')
    expect(localeFromPath('/pseudonym')).toBe('en')
    expect(localeFromPath('/faq/pseudo')).toBe('en')
  })

  it.each([
    ['/', '/pseudo/'],
    ['/faq', '/pseudo/faq'],
  ])('translates between %s and %s in both directions', (english, pseudo) => {
    expect(pathInLocale(english, PSEUDO)).toBe(pseudo)
    expect(pathInLocale(pseudo, 'en')).toBe(english)
    expect(pathInLocale(pseudo, PSEUDO)).toBe(pseudo)
    expect(pathInLocale(english, 'en')).toBe(english)
  })

  it('accepts a locale home page typed without its trailing slash', () => {
    expect(pathInLocale('/pseudo', PSEUDO)).toBe('/pseudo/')
    expect(pathInLocale('/pseudo', 'en')).toBe('/')
  })

  it('names routes per locale', () => {
    expect(localizedRouteName('faq', 'en')).toBe('faq')
    expect(localizedRouteName('faq', 'pseudo')).toBe('faq-pseudo')
  })
})

describe('a published language', () => {
  it('keeps the old language when a navigation is refused', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    followRouteLocale(router)
    await router.push('/faq')
    router.beforeEach((to) => to.path !== '/pseudo/faq')
    await router.push('/pseudo/faq')

    expect(getLocale()).toBe('en')
  })

  it('shows a page in its own language, with links that stay in it', async () => {
    const { wrapper } = await mountAt('/pseudo/faq')
    const site = wrapper
      .findAll('header a, footer a:not([hreflang]), article a')
      .map((a) => a.attributes('href')!)
    const internal = site.filter((href) => href.startsWith('/'))

    expect(wrapper.get('.site-nav a').text()).not.toBe(enMessages['site.nav.faq'])
    expect(internal.length).toBeGreaterThan(0)
    expect(internal.filter((href) => !href.startsWith('/pseudo'))).toEqual([])
    expect(wrapper.find('article a[href="/pseudo/privacy"]').exists()).toBe(true)
  })

  it('marks untranslated content with the language it is really in (R-S5)', async () => {
    const { wrapper } = await mountAt('/pseudo/faq')

    expect(wrapper.get('article').attributes('lang')).toBe('en')
    expect(wrapper.text()).toContain('Frequently Asked Questions')
  })

  it('declares its language, title, canonical URL and alternates', async () => {
    await mountAt('/pseudo/credits')

    expect(document.documentElement.lang).toBe('pseudo')
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.title).toContain(enMessages['site.seo.credits.title'])
    expect(document.title).not.toBe(enMessages['site.seo.credits.title'])
    expect(hrefs('link[rel="canonical"]')).toEqual([`${siteBaseUrl}/pseudo/credits`])
    expect(hrefs('link[rel="alternate"]')).toEqual([
      ...supportedLocales.map(({ code }) => `${siteBaseUrl}${pathInLocale('/credits', code)}`),
      `${siteBaseUrl}/credits`,
    ])
    expect(hrefs('link[rel="alternate"]')).toContain(`${siteBaseUrl}/pseudo/credits`)
  })

  it('names the English page as the original where it has no translation', async () => {
    await mountAt('/pseudo/faq')

    expect(hrefs('link[rel="canonical"]')).toEqual([`${siteBaseUrl}/faq`])
    expect(hrefs('link[rel="alternate"]')).toEqual([])
  })

  it('is left out of the translations of a page it has no text for', async () => {
    await mountAt('/faq')

    expect(hrefs('link[rel="canonical"]')).toEqual([`${siteBaseUrl}/faq`])
    expect(hrefs('link[rel="alternate"]')).toContain(`${siteBaseUrl}/ja/faq`)
    expect(hrefs('link[rel="alternate"]')).not.toContain(`${siteBaseUrl}/pseudo/faq`)
  })

  it('shows the not-found page in the language of the address', async () => {
    const { wrapper } = await mountAt('/pseudo/nope')

    expect(wrapper.get('h1').text()).not.toBe(enMessages['notFound.heading'])
    expect(wrapper.get('main a').attributes('href')).toBe('/pseudo/')
  })
})

describe('changing the language', () => {
  it('stays on the page, keeps its query and fragment, and saves the choice', async () => {
    const { wrapper, router } = await mountAt('/faq?a=1#b')
    await switchLocale(router, PSEUDO)

    expect(router.currentRoute.value.fullPath).toBe('/pseudo/faq?a=1#b')
    expect(getLocale()).toBe('pseudo')
    expect(wrapper.get('.site-nav a').attributes('href')).toBe('/pseudo/faq')
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('pseudo')
  })

  it('still works where the browser refuses to save it', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const { router } = await mountAt('/faq')
    await switchLocale(router, PSEUDO)

    expect(router.currentRoute.value.path).toBe('/pseudo/faq')
  })

  it('shows earlier pages in the new language when going back', async () => {
    const { router } = await mountAt('/privacy')
    await router.push('/faq')
    await switchLocale(router, PSEUDO)
    router.back()

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/pseudo/privacy'))
    expect(getLocale()).toBe('pseudo')
  })
})
