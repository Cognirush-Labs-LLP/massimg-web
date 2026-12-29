// F1 verification (Technical Design §12.3, docs/assumptions.md): proves a production build
// emits real, route-specific static HTML for every route — "fetch a route's HTML file from
// disk directly, and assert its content is present without executing any script." A plain
// node:fs read is the literal, unambiguous satisfaction of "no script execution": even a
// headless browser with JS disabled is still a browser engine, not a disk read. Run via
// `pnpm build && pnpm verify:ssg`; see docs/task-notes/T31.md and T43.md.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, sep } from 'node:path'

const dist = join(process.cwd(), 'dist')

// One entry per route this task is responsible for proving. T43 added the faq/privacy/terms/
// desktop routes; their "resolves to a page rather than a 404" Done-when clause is checked
// here at the same disk level as the original tool-route check.
const routeChecks = [
  {
    file: join(dist, 'index.html'),
    checks: [
      [/<title>[^<]+<\/title>/i, 'non-empty <title>'],
      [/Compressor/, "renders the tool header wordmark ('Compressor')"],
      [/Compress/, "renders the primary action's real label text ('Compress …')"],
    ],
  },
  {
    file: join(dist, 'faq.html'),
    checks: [[/Frequently Asked Questions/, 'renders the FAQ page heading']],
  },
  {
    file: join(dist, 'privacy.html'),
    checks: [[/Privacy Policy/, 'renders the Privacy page heading']],
  },
  {
    file: join(dist, 'terms.html'),
    checks: [[/Terms of Service/, 'renders the Terms page heading']],
  },
  {
    file: join(dist, 'credits.html'),
    checks: [[/Credits and licenses/, 'renders the Credits page heading']],
  },
  {
    file: join(dist, 'desktop.html'),
    checks: [[/Desktop version/, 'renders the Desktop page heading']],
  },
]

let failed = false

for (const { file, checks } of routeChecks) {
  if (!existsSync(file)) {
    console.error(`F1 check: ${file} not found — run \`pnpm build\` first.`)
    failed = true
    continue
  }

  const html = readFileSync(file, 'utf8')
  const failures = checks.filter(([pattern]) => !pattern.test(html))

  for (const [, label] of failures) {
    console.error(`F1 check: ${file} missing — ${label}`)
    failed = true
  }
}

// The not-found page is built like a route but is not one: it has no canonical URL, is not in the
// sitemap and is excluded from the per-route SEO checks below, so it is checked on its own here.
const notFoundFile = join(dist, '404.html')
if (!existsSync(notFoundFile)) {
  console.error(`404 check: ${notFoundFile} not found — run \`pnpm build\` first.`)
  failed = true
} else {
  const html = readFileSync(notFoundFile, 'utf8')
  const notFoundChecks = [
    [/Page not found/.test(html), 'renders the not-found heading'],
    [/<a [^>]*href="\/"/.test(html), 'links to the home page'],
    [/<meta name="robots" content="noindex">/.test(html), 'tells search engines not to index it'],
    [!/rel="canonical"/.test(html), 'declares no canonical URL'],
  ]
  for (const [ok, label] of notFoundChecks) {
    if (!ok) {
      console.error(`404 check: ${notFoundFile} — ${label} failed`)
      failed = true
    }
  }
}

if (failed) {
  process.exit(1)
}

console.log(
  `F1 check: all ${routeChecks.length} routes contain real, route-specific content on disk without executing any script — pass.`,
)

// T45 (R-S6, Technical Design §12.5): every route's <title> and canonical <link> must be
// non-empty, and the canonical must be the route's own address, unless the page has no translation
// and shows the English text: that one must name the English page. Proven here the same way F1 was,
// by reading the built files off disk rather than executing anything.

function extractTitle(html) {
  return /<title>([^<]*)<\/title>/i.exec(html)?.[1]?.trim() ?? ''
}

function extractCanonical(html) {
  return (
    /<link[^>]*\brel=["']canonical["'][^>]*\bhref=["']([^"']*)["'][^>]*>/i
      .exec(html)?.[1]
      ?.trim() ?? ''
  )
}

function firstDuplicate(values) {
  const seen = new Set()
  for (const value of values) {
    if (seen.has(value)) {
      return value
    }
    seen.add(value)
  }
  return undefined
}

let seoFailed = false

// Every page the build wrote, translated ones (dist/<locale>/...) included, so a language added
// to the site is checked without being listed here.
const pageFiles = readdirSync(dist, { recursive: true })
  .map((name) => name.split(sep).join('/'))
  .filter((name) => name.endsWith('.html') && name !== '404.html')

const seoEntries = pageFiles.map((file) => {
  const html = readFileSync(join(dist, file), 'utf8')
  return {
    file,
    path: `/${file.replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '')}`,
    // Set on the pages that come from content/: the language their text is written in.
    contentLang: /<article[^>]*\blang="([^"]*)"/i.exec(html)?.[1],
    title: extractTitle(html),
    canonical: extractCanonical(html),
    lang: /<html[^>]*\blang="([^"]*)"/i.exec(html)?.[1] ?? '',
    alternates: [...html.matchAll(/<link[^>]*\brel="alternate"[^>]*>/gi)].map(
      ([tag]) => /\bhref="([^"]*)"/i.exec(tag)?.[1] ?? '',
    ),
  }
})

const rootLang = seoEntries.find((entry) => entry.file === 'index.html')?.lang
const canonicals = new Set(seoEntries.map((entry) => entry.canonical))
const isUntranslated = ({ contentLang, lang }) => contentLang !== undefined && contentLang !== lang
const ownCanonicals = seoEntries
  .filter((entry) => !isUntranslated(entry))
  .map((entry) => entry.canonical)

for (const entry of seoEntries) {
  const { file, path, title, canonical, lang, alternates } = entry
  const problems = []
  if (!title) problems.push('has no <title>')
  const expectedPath = isUntranslated(entry) ? path.slice(`/${lang}`.length) : path
  if (!canonical) {
    problems.push('has no canonical <link>')
  } else if (new URL(canonical).pathname !== expectedPath) {
    problems.push(`names ${canonical} as canonical, expected ${expectedPath}`)
  }
  if (isUntranslated(entry) && alternates.length > 0) {
    problems.push('has no translation but declares hreflang alternates')
  }

  // Files in dist/ja/ are Japanese; files directly in dist/ are in the default language.
  const expectedLang = file.includes('/') ? file.split('/')[0] : rootLang
  if (!lang || lang !== expectedLang) {
    problems.push(`declares lang="${lang}", expected "${expectedLang}"`)
  }

  if (alternates.length > 0 && !alternates.includes(canonical)) {
    problems.push('leaves itself out of its hreflang alternates')
  }
  for (const href of alternates.filter((href) => !canonicals.has(href))) {
    problems.push(`names a hreflang alternate that is not a page: ${href}`)
  }

  for (const problem of problems) {
    console.error(`T45 check: ${file} ${problem}.`)
    seoFailed = true
  }
}

// Within one language: a translation may legitimately keep a title such as "FAQ" unchanged.
const duplicateTitle = firstDuplicate(seoEntries.map((entry) => `${entry.lang}: ${entry.title}`))
if (duplicateTitle) {
  console.error(`T45 check: title "${duplicateTitle}" is shared by more than one route.`)
  seoFailed = true
}

const duplicateCanonical = firstDuplicate(ownCanonicals)
if (duplicateCanonical) {
  console.error(`T45 check: canonical "${duplicateCanonical}" is shared by more than one route.`)
  seoFailed = true
}

// R-S8/R-S9: sitemap.xml lists exactly the routes that are their own canonical page, and robots.txt's Sitemap: line matches it.

const sitemapFile = join(dist, 'sitemap.xml')
const robotsFile = join(dist, 'robots.txt')

if (!existsSync(sitemapFile)) {
  console.error(`T45 check: ${sitemapFile} not found — run \`pnpm build\` first.`)
  seoFailed = true
} else if (!existsSync(robotsFile)) {
  console.error(`T45 check: ${robotsFile} not found — run \`pnpm build\` first.`)
  seoFailed = true
} else {
  const sitemapXml = readFileSync(sitemapFile, 'utf8')
  const sitemapLocs = [...sitemapXml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1])

  if ([...sitemapLocs].sort().join('\n') !== [...ownCanonicals].sort().join('\n')) {
    console.error(
      `T45 check: sitemap.xml lists ${sitemapLocs.length} URLs, expected exactly the ${ownCanonicals.length} canonical ones.`,
    )
    seoFailed = true
  }

  const robotsTxt = readFileSync(robotsFile, 'utf8')
  const sitemapLine = /^Sitemap:\s*(\S+)$/m.exec(robotsTxt)?.[1]

  if (!sitemapLine || !sitemapLine.endsWith('/sitemap.xml')) {
    console.error(
      `T45 check: robots.txt's Sitemap: line ("${sitemapLine}") doesn't name sitemap.xml.`,
    )
    seoFailed = true
  }
}

if (seoFailed) {
  process.exit(1)
}

console.log(
  `T45 check: all ${seoEntries.length} routes have a title and the right canonical tag, and sitemap.xml (${ownCanonicals.length} URLs) and robots.txt agree — pass.`,
)

// T49 (R-V4): the licence texts the credits page links must actually be in dist/, and must stay
// out of the service worker's precache. scripts/copy-licenses.mjs runs after Workbox, so the
// second check is what fails loudly if workbox.globPatterns is ever widened to reach them —
// precaching 200KB+ of legal text on every install would be a silent regression otherwise.

const { loadValidatedManifest } = await import('./licenses-manifest.mjs')

let licenceFailed = false
let licenceFileCount = 0

try {
  for (const component of loadValidatedManifest()) {
    for (const file of component.files) {
      const served = join(dist, '3rd_party_licenses', component.directory, file)
      licenceFileCount += 1
      if (!existsSync(served)) {
        console.error(`T49 check: ${served} not found — did scripts/copy-licenses.mjs run?`)
        licenceFailed = true
      } else if (readFileSync(served, 'utf8').trim() === '') {
        console.error(`T49 check: ${served} is empty.`)
        licenceFailed = true
      }
    }
  }
} catch (error) {
  console.error(`T49 check: ${error.message}`)
  licenceFailed = true
}

// Matches precache manifest entries (`{url:"3rd_party_licenses/...",revision:...}`) only: sw.js
// also names the directory in the navigation fallback denylist, which is not precaching.
const serviceWorker = join(dist, 'sw.js')
if (
  existsSync(serviceWorker) &&
  /url:\s*"\/?3rd_party_licenses\//.test(readFileSync(serviceWorker, 'utf8'))
) {
  console.error(
    'T49 check: sw.js references 3rd_party_licenses — the licence texts have entered the ' +
      'precache manifest. Narrow workbox.globPatterns in vite.config.ts.',
  )
  licenceFailed = true
}

if (licenceFailed) {
  process.exit(1)
}

console.log(
  `T49 check: all ${licenceFileCount} credited licence files are served from dist/ and none is precached — pass.`,
)
