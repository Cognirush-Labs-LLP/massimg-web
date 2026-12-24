import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { createHead, renderDOMHead } from '@unhead/vue/client'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from '@/app/App.vue'
import { routes } from '@/app/router'
import { siteBaseUrl } from '@/config/site'
import { getLocale, setLocale } from './locale'
import { followRouteLocale, localeFromPath, localizedRouteName, pathInLocale } from './localePaths'
import enMessages from './en/messages.json'

// Publishes the test-only 'pseudo' locale as a second language, so that everything a real one goes
// through is exercised while English is the only one shipped. Its text is English wrapped in
// direction marks, so it is never equal to the English text.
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

describe('a second published language', () => {
  it('keeps the old language when a navigation is refused', async () => {
    const { router } = await mountAt('/faq')
    router.beforeEach((to) => to.path !== '/pseudo/faq')
    await router.push('/pseudo/faq')

    expect(getLocale()).toBe('en')
  })

  it('shows a page in its own language, with links that stay in it', async () => {
    const { wrapper } = await mountAt('/pseudo/faq')
    const site = wrapper.findAll('header a, footer a, article a').map((a) => a.attributes('href')!)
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
    await mountAt('/pseudo/faq')

    expect(document.documentElement.lang).toBe('pseudo')
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.title).toContain(enMessages['site.seo.faq.title'])
    expect(document.title).not.toBe(enMessages['site.seo.faq.title'])
    expect(hrefs('link[rel="canonical"]')).toEqual([`${siteBaseUrl}/pseudo/faq`])
    expect(hrefs('link[rel="alternate"]')).toEqual([
      `${siteBaseUrl}/faq`,
      `${siteBaseUrl}/pseudo/faq`,
      `${siteBaseUrl}/faq`,
    ])
  })

  it('shows the not-found page in the language of the address', async () => {
    const { wrapper } = await mountAt('/pseudo/nope')

    expect(wrapper.get('h1').text()).not.toBe(enMessages['notFound.heading'])
    expect(wrapper.get('main a').attributes('href')).toBe('/pseudo/')
  })
})
