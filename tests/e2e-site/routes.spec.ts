import { readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

// T51: the public routes, and the three files search engines and crawlers read, as the production
// build serves them (see playwright.site.config.ts for why this is not the dev server).
//
// What is compared against what: the set of routes is read from dist/ — the same source
// scripts/generate-seo-files.mjs reads — rather than repeated here, so a page added to the router
// that this file does not list still has to appear in the sitemap and still has to render. The
// per-page expectations below are the part that is written by hand, and the "every built page is
// covered" test fails if a page exists that they do not name.

const DIST = join(process.cwd(), 'dist')

interface PublicRoute {
  path: string
  /** Matches dist/<file>.html: the root route is index.html. */
  file: string
  title: RegExp
  /** The one <h1>. On the tool route it is the wordmark, the same in every language. */
  heading: string
  isTool?: true
}

const ROUTES: PublicRoute[] = [
  {
    path: '/',
    file: 'index.html',
    title: /^Mass Image Compressor/,
    heading: 'Mass Image Compressor',
    isTool: true,
  },
  { path: '/faq', file: 'faq.html', title: /^FAQ/, heading: 'Frequently Asked Questions' },
  { path: '/privacy', file: 'privacy.html', title: /^Privacy/, heading: 'Privacy Policy' },
  { path: '/terms', file: 'terms.html', title: /^Terms of Service/, heading: 'Terms of Service' },
  { path: '/credits', file: 'credits.html', title: /^Credits/, heading: 'Credits and licenses' },
  { path: '/desktop', file: 'desktop.html', title: /^Desktop/, heading: 'Desktop version' },
  {
    path: '/ja/',
    file: 'ja/index.html',
    title: /画像圧縮ツール$/,
    heading: 'Mass Image Compressor',
    isTool: true,
  },
  { path: '/ja/faq', file: 'ja/faq.html', title: /^よくある質問/, heading: 'よくある質問' },
  // Privacy and Terms are in English on purpose (docs/lang/README.md).
  {
    path: '/ja/privacy',
    file: 'ja/privacy.html',
    title: /^プライバシー/,
    heading: 'Privacy Policy',
  },
  { path: '/ja/terms', file: 'ja/terms.html', title: /^利用規約/, heading: 'Terms of Service' },
  {
    path: '/ja/credits',
    file: 'ja/credits.html',
    title: /^クレジット/,
    heading: 'クレジットとライセンス',
  },
  {
    path: '/ja/desktop',
    file: 'ja/desktop.html',
    title: /^デスクトップ版/,
    heading: 'デスクトップ版',
  },
  {
    path: '/zh-Hans/',
    file: 'zh-Hans/index.html',
    title: /图片压缩工具$/,
    heading: 'Mass Image Compressor',
    isTool: true,
  },
  { path: '/zh-Hans/faq', file: 'zh-Hans/faq.html', title: /^常见问题/, heading: '常见问题' },
  {
    path: '/zh-Hans/privacy',
    file: 'zh-Hans/privacy.html',
    title: /^隐私/,
    heading: 'Privacy Policy',
  },
  {
    path: '/zh-Hans/terms',
    file: 'zh-Hans/terms.html',
    title: /^服务条款/,
    heading: 'Terms of Service',
  },
  {
    path: '/zh-Hans/credits',
    file: 'zh-Hans/credits.html',
    title: /^致谢/,
    heading: '致谢与许可证',
  },
  {
    path: '/zh-Hans/desktop',
    file: 'zh-Hans/desktop.html',
    title: /^桌面版/,
    heading: '桌面版',
  },
  {
    path: '/ru/',
    file: 'ru/index.html',
    title: /сжатие изображений с открытым кодом$/,
    heading: 'Mass Image Compressor',
    isTool: true,
  },
  { path: '/ru/faq', file: 'ru/faq.html', title: /^Вопросы и ответы/, heading: 'Вопросы и ответы' },
  {
    path: '/ru/privacy',
    file: 'ru/privacy.html',
    title: /^Конфиденциальность/,
    heading: 'Privacy Policy',
  },
  {
    path: '/ru/terms',
    file: 'ru/terms.html',
    title: /^Условия использования/,
    heading: 'Terms of Service',
  },
  {
    path: '/ru/credits',
    file: 'ru/credits.html',
    title: /^Благодарности/,
    heading: 'Благодарности и лицензии',
  },
  {
    path: '/ru/desktop',
    file: 'ru/desktop.html',
    title: /^Приложение для компьютера/,
    heading: 'Приложение для компьютера',
  },
  {
    path: '/fr/',
    file: 'fr/index.html',
    title: /gratuite et open source$/,
    heading: 'Mass Image Compressor',
    isTool: true,
  },
  { path: '/fr/faq', file: 'fr/faq.html', title: /^FAQ/, heading: 'Questions fréquentes' },
  {
    path: '/fr/privacy',
    file: 'fr/privacy.html',
    title: /^Confidentialité/,
    heading: 'Privacy Policy',
  },
  {
    path: '/fr/terms',
    file: 'fr/terms.html',
    title: /^Conditions d'utilisation/,
    heading: 'Terms of Service',
  },
  {
    path: '/fr/credits',
    file: 'fr/credits.html',
    title: /^Crédits/,
    heading: 'Crédits et licences',
  },
  {
    path: '/fr/desktop',
    file: 'fr/desktop.html',
    title: /^Application de bureau/,
    heading: 'Application de bureau',
  },
  {
    path: '/de/',
    file: 'de/index.html',
    title: /kostenlos und Open Source$/,
    heading: 'Mass Image Compressor',
    isTool: true,
  },
  { path: '/de/faq', file: 'de/faq.html', title: /^FAQ/, heading: 'Häufig gestellte Fragen' },
  {
    path: '/de/privacy',
    file: 'de/privacy.html',
    title: /^Datenschutz/,
    heading: 'Privacy Policy',
  },
  {
    path: '/de/terms',
    file: 'de/terms.html',
    title: /^Nutzungsbedingungen/,
    heading: 'Terms of Service',
  },
  {
    path: '/de/credits',
    file: 'de/credits.html',
    title: /^Credits und Lizenzen/,
    heading: 'Credits und Lizenzen',
  },
  { path: '/de/desktop', file: 'de/desktop.html', title: /^Desktop-App/, heading: 'Desktop-App' },
  {
    path: '/pt-BR/',
    file: 'pt-BR/index.html',
    title: /gratuita e de código aberto$/,
    heading: 'Mass Image Compressor',
    isTool: true,
  },
  { path: '/pt-BR/faq', file: 'pt-BR/faq.html', title: /^FAQ/, heading: 'Perguntas frequentes' },
  {
    path: '/pt-BR/privacy',
    file: 'pt-BR/privacy.html',
    title: /^Privacidade/,
    heading: 'Privacy Policy',
  },
  {
    path: '/pt-BR/terms',
    file: 'pt-BR/terms.html',
    title: /^Termos de uso/,
    heading: 'Terms of Service',
  },
  {
    path: '/pt-BR/credits',
    file: 'pt-BR/credits.html',
    title: /^Créditos e licenças/,
    heading: 'Créditos e licenças',
  },
  {
    path: '/pt-BR/desktop',
    file: 'pt-BR/desktop.html',
    title: /^Aplicativo para computador/,
    heading: 'Aplicativo para computador',
  },
  {
    path: '/es/',
    file: 'es/index.html',
    title: /gratuito y de código abierto$/,
    heading: 'Mass Image Compressor',
    isTool: true,
  },
  {
    path: '/es/faq',
    file: 'es/faq.html',
    title: /^Preguntas frecuentes/,
    heading: 'Preguntas frecuentes',
  },
  {
    path: '/es/privacy',
    file: 'es/privacy.html',
    title: /^Privacidad/,
    heading: 'Privacy Policy',
  },
  {
    path: '/es/terms',
    file: 'es/terms.html',
    title: /^Términos de uso/,
    heading: 'Terms of Service',
  },
  {
    path: '/es/credits',
    file: 'es/credits.html',
    title: /^Créditos y licencias/,
    heading: 'Créditos y licencias',
  },
  {
    path: '/es/desktop',
    file: 'es/desktop.html',
    title: /^Aplicación de escritorio/,
    heading: 'Aplicación de escritorio',
  },
]

/** Records page errors and console errors, so a page that renders but throws still fails. */
function watchForErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  return errors
}

function routePathFor(file: string): string {
  return `/${file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')}`
}

/** The address the preview server answers with the built file itself. */
function fileUrl({ path, file }: PublicRoute): string {
  return file.endsWith('index.html') ? path : `/${file}`
}

/** Privacy and Terms are in English in every language, so the English page is the one to index. */
function canonicalPathOf({ path }: PublicRoute): string {
  return path.replace(/^\/[^/]+(?=\/(privacy|terms)$)/, '')
}

const INDEXED = ROUTES.filter((route) => canonicalPathOf(route) === route.path)

function canonicalOf(html: string): string {
  const match = /<link[^>]*\brel=["']canonical["'][^>]*\bhref=["']([^"']+)["']/i.exec(html)
  return match?.[1] ?? ''
}

test('every page the build produced is covered by this file', () => {
  const built = readdirSync(DIST, { recursive: true, encoding: 'utf8' })
    .map((name) => name.split(sep).join('/'))
    // 404.html is the page the host serves for an unknown address, not a page of the site: it
    // has its own tests below and is not in the sitemap.
    .filter((name) => name.endsWith('.html') && name !== '404.html')
    .map(routePathFor)
    .sort()

  expect(ROUTES.map((route) => route.path).sort()).toEqual(built)
})

for (const route of ROUTES) {
  test.describe(`route ${route.path}`, () => {
    test('loads, renders its content and throws nothing', async ({ page }) => {
      const errors = watchForErrors(page)
      const response = await page.goto(route.path)

      expect(response?.status()).toBe(200)
      await expect(page).toHaveTitle(route.title)

      await expect(page.getByRole('heading', { level: 1 })).toHaveText(route.heading)
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
      if (route.isTool) {
        await expect(
          page.getByRole('button', {
            name: /^(Select images|画像を選択|选择图片|Выбрать изображения|Choisir des images|Bilder auswählen|Selecionar imagens|Seleccionar imágenes)$/,
          }),
        ).toBeVisible()
      }

      expect(errors).toEqual([])
    })

    test('is real HTML before any script runs, with the right canonical URL', async ({
      request,
    }) => {
      // The file itself, not what the router would draw: this is what a crawler receives.
      const response = await request.get(fileUrl(route))
      expect(response.status()).toBe(200)
      const html = await response.text()

      expect(/<title>([^<]*)<\/title>/i.exec(html)?.[1] ?? '').toMatch(route.title)
      expect(html).toMatch(new RegExp(`<h1[^>]*>${route.heading}</h1>`))
      expect(new URL(canonicalOf(html)).pathname).toBe(canonicalPathOf(route))

      // The translations a crawler is told about, and can follow links to.
      const hreflangs = [...html.matchAll(/<link[^>]*rel="alternate"[^>]*hreflang="([^"]+)"/g)]
      expect(hreflangs).toHaveLength(/\/(privacy|terms)$/.test(route.path) ? 0 : 9)
      if (!route.isTool) {
        const page = route.path.split('/').pop()!
        for (const prefix of ['', '/ja', '/zh-Hans', '/ru', '/fr', '/de', '/pt-BR', '/es']) {
          expect(html).toMatch(new RegExp(`<a [^>]*href="${prefix}/${page}"[^>]*hreflang=`))
        }
      }
    })
  })
}

test.describe('not-found page', () => {
  test('is real HTML that search engines are told to skip, with no canonical URL', async ({
    request,
  }) => {
    // The file the host serves for an unknown address, fetched as a file: the preview server
    // answers unknown addresses with the tool page, so it cannot stand in for the host here.
    const response = await request.get('/404.html')
    expect(response.status()).toBe(200)
    const html = await response.text()

    expect(/<title>([^<]*)<\/title>/i.exec(html)?.[1] ?? '').toMatch(/^Page not found/)
    expect(html).toContain('<meta name="robots" content="noindex">')
    expect(canonicalOf(html)).toBe('')
    expect(html).toContain('Page not found')
  })

  test('is what the browser shows for an unknown address, and leads home', async ({ page }) => {
    const errors = watchForErrors(page)
    await page.goto('/this/is/not/a/page')

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found')
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)

    await page.getByRole('main').getByRole('link', { name: 'Back to the home page' }).click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.getByRole('button', { name: 'Select images' })).toBeVisible()

    expect(errors).toEqual([])
  })
})

test('the footer and header reach every public page without a reload', async ({ page }) => {
  const errors = watchForErrors(page)
  await page.goto('/')

  // The tool route's compact footer carries every site-level link.
  for (const [name, path] of [
    ['FAQ', '/faq'],
    ['Privacy', '/privacy'],
    ['Terms', '/terms'],
    ['Credits', '/credits'],
  ] as const) {
    await page.goto('/')
    // Clicking while the page's own scripts are still loading makes WebKit log the cancelled
    // fetches as errors ("Cannot load .../rolldown-runtime-*.js due to access control checks"),
    // which would fail the error check below for a reason that is about the test, not the page.
    await page.waitForLoadState('networkidle')
    await page.evaluate(() => {
      ;(globalThis as unknown as { __stayed: boolean }).__stayed = true
    })
    await page.getByRole('contentinfo').getByRole('link', { name, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${path}$`))
    // The marker survives only if navigation stayed inside the single-page app.
    expect(
      await page.evaluate(() => (globalThis as unknown as { __stayed?: boolean }).__stayed),
    ).toBe(true)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  }

  // A content page's own header leads onward and back.
  await page.goto('/faq')
  await page.getByRole('banner').getByRole('link', { name: 'Desktop' }).click()
  await expect(page).toHaveURL(/\/desktop$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Desktop version')

  expect(errors).toEqual([])
})

test.describe('sitemap.xml', () => {
  test('lists every page that is not a copy exactly once, under its canonical URL', async ({
    request,
  }) => {
    const response = await request.get('/sitemap.xml')
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toMatch(/xml/)

    const xml = await response.text()
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!)

    expect(new Set(locations).size, 'no page is listed twice').toBe(locations.length)
    expect(locations).toHaveLength(INDEXED.length)
    expect(locations.some((location) => location.includes('404'))).toBe(false)

    for (const route of INDEXED) {
      const page = await request.get(fileUrl(route))
      const canonical = canonicalOf(await page.text())
      expect(canonical, `${route.path} declares a canonical URL`).not.toBe('')
      expect(locations, `the sitemap lists ${route.path} as it declares itself`).toContain(
        canonical,
      )
    }
  })
})

test('llms.txt lists the same pages, each with its whole title and description', async ({
  request,
}) => {
  const response = await request.get('/llms.txt')
  expect(response.status()).toBe(200)
  const lines = (await response.text()).split('\n').filter((line) => line.startsWith('- ['))

  expect(lines).toHaveLength(INDEXED.length)
  for (const { path } of INDEXED) {
    const [, language = 'en', page = 'tool'] = /^(?:\/(.+)(?=\/))?\/(.+)?$/.exec(path)!
    const messages = JSON.parse(
      readFileSync(join(process.cwd(), 'src/i18n', language, 'messages.json'), 'utf8'),
    ) as Record<string, string>
    const line = lines.find((line) => new URL(/\]\(([^)]+)\)/.exec(line)![1]!).pathname === path)
    expect(line).toContain(`[${messages[`site.seo.${page}.title`]}](`)
    expect(line?.endsWith(`: ${messages[`site.seo.${page}.description`]}`), line).toBe(true)
  }
})

test.describe('robots.txt', () => {
  test('welcomes crawlers to every page and points at the sitemap', async ({ request }) => {
    const response = await request.get('/robots.txt')
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toMatch(/text\/plain/)

    const text = await response.text()
    expect(text).toMatch(/^User-agent: \*\nAllow: \/$/m)
    expect(text, 'nothing is disallowed').not.toMatch(/^Disallow:\s*\S/m)

    const sitemap = await (await request.get('/sitemap.xml')).text()
    const firstLocation = /<loc>([^<]+)<\/loc>/.exec(sitemap)![1]!
    const origin = new URL(firstLocation).origin
    expect(text).toContain(`Sitemap: ${origin}/sitemap.xml`)
  })
})
