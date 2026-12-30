// Site configuration (T31, Technical Design §12.2). Single source of truth for the canonical
// production base URL, the supported-locale list and the default locale (from ./locales.ts) —
// router base paths, canonical/OG URLs, JSON-LD `url` fields, sitemap.xml, robots.txt's Sitemap
// line and the hreflang alternates (§11) all read from this module rather than repeating either
// value per file.
//
// Distinct from Vite's own `build.base` option, which is a deployment sub-path for built assets
// and has nothing to do with which URL the site is canonicalized to or which locales exist.

export { defaultLocale, supportedLocales, type SiteLocale, type SiteLocaleCode } from './locales'

// Reused in Open Graph `og:site_name` and JSON-LD `name` fields (T45, Technical Design §12.5) so
// every route's structured data agrees with the one name index.html's static fallback title uses.
export const siteName = 'Mass Image Compressor'

/**
 * Normalises a raw base-URL string: trims whitespace and any trailing slashes. Exported
 * separately from `siteBaseUrl` so it's testable against arbitrary input without having to vary
 * `import.meta.env` per test case.
 *
 * Falls back to an unmistakably-non-production placeholder rather than throwing, so `pnpm dev`
 * and `pnpm build` both work with no `.env` changes — but the placeholder can never be mistaken
 * for a real canonical URL if it leaks into a canonical tag, JSON-LD or sitemap.xml (T45/T52).
 */
export function resolveSiteBaseUrl(raw: string | undefined): string {
  const trimmed = raw?.trim()
  if (!trimmed) {
    return 'https://site-base-url-not-set.invalid'
  }
  return trimmed.replace(/\/+$/, '')
}

// Read from an env var (Vite convention: `import.meta.env.*`, statically replaced at build
// time) rather than hardcoded, so a local or staging build never claims to be the production
// canonical URL in canonical tags, JSON-LD or sitemap.xml. See .env.example.
export const siteBaseUrl = resolveSiteBaseUrl(import.meta.env.VITE_SITE_BASE_URL)

/**
 * Who runs this deployment and where users reach them. Components import these directly, and
 * content/<locale>/*.md refers to them as `{{legalName}}`, `{{supportEmail}}`, `{{sourceUrl}}`
 * and `{{desktopDownloadUrl}}` (substituted in src/app/content/content.ts). The tool page's
 * structured data names the organization from the same block (src/app/seo/buildRouteSeo.ts).
 *
 * A fork edits this block and rewrites the legal pages. Terms sections 10 and 11 name the
 * upstream author on purpose and are not tokenised; see CONTRIBUTING.md, "Forking".
 */
export const operator = {
  legalName: 'Cognirush Labs LLP',
  websiteUrl: 'https://cognirush.com/',
  /** The organization's own profile page, not this project's repository. */
  profileUrl: 'https://github.com/Cognirush-Labs-LLP',
  supportEmail: 'support@cognirush.com',
  sourceUrl: 'https://github.com/Cognirush-Labs-LLP/massimg-web',
  desktopDownloadUrl: 'https://mic.cognirush.com/download/',
} as const
