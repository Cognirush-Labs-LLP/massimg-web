import { defaultLocale, supportedLocales, type SiteLocaleCode } from '@/config/site'
import { START_LOCATION, type Router } from 'vue-router'
import { currentLocale, setLocale, type LocaleCode } from './locale'
import { LANGUAGE_STORAGE_KEY } from './openingScript'

/** The URL prefix of a locale: none for the default one, `/<code>` for every other. */
export function localePrefix(code: SiteLocaleCode): string {
  return code === defaultLocale ? '' : `/${code}`
}

/** The locale a path belongs to. A path under no locale prefix belongs to the default locale. */
export function localeFromPath(path: string): SiteLocaleCode {
  const firstSegment = path.split('/')[1]
  return supportedLocales.find(({ code }) => code === firstSegment)?.code ?? defaultLocale
}

/**
 * The same page's path under another locale: `/faq` and `/ja/faq` are the same page. A locale's
 * home page keeps its trailing slash (`/ja/`), which is what makes the build write it as
 * ja/index.html. Written as ja.html it would sit beside the directory ja/, and Apache answers
 * /ja with a redirect to the directory whatever the rewrite rules say.
 */
export function pathInLocale(path: string, code: SiteLocaleCode): string {
  const bare = path.slice(localePrefix(localeFromPath(path)).length)
  return `${localePrefix(code)}${bare || '/'}`
}

function isPublished(code: LocaleCode): code is SiteLocaleCode {
  return supportedLocales.some((locale) => locale.code === code)
}

/**
 * The route name of `page` in a locale. A locale that has no routes, such as the test-only
 * 'pseudo' one, gets the default locale's name: RouterLink throws on a name that does not exist.
 */
export function localizedRouteName(page: string, code: LocaleCode = currentLocale.value): string {
  return code !== defaultLocale && isPublished(code) ? `${page}-${code}` : page
}

/** Makes the interface language follow the address, on the client and in the prerender pass. */
export function followRouteLocale(router: Router): void {
  router.afterEach((to, _from, failure) => {
    if (!failure) {
      setLocale(localeFromPath(to.path))
    }
  })
}

/**
 * Keeps the browser's Back button from undoing a change of language. The change replaces only the
 * current history entry, so earlier ones still hold addresses in the old language; going back to one
 * shows that page in the current language instead. The first navigation is left alone: that address
 * is what decides the language.
 */
export function keepLocaleOnBack(router: Router): void {
  router.beforeEach((to, from) => {
    const locale = currentLocale.value
    if (from === START_LOCATION || !isPublished(locale) || localeFromPath(to.path) === locale) {
      return
    }
    return { path: pathInLocale(to.path, locale), query: to.query, hash: to.hash, replace: true }
  })
}

/** Remembers the language the visitor chose, for the script in openingScript.ts. */
export function saveLocaleChoice(code: SiteLocaleCode): void {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, code)
  } catch {
    // The browser blocks site data: the choice lasts for this visit only.
  }
}

/** Shows this page in another language, without a reload, and remembers the choice. */
export async function switchLocale(router: Router, code: SiteLocaleCode): Promise<void> {
  saveLocaleChoice(code)
  const { path, query, hash } = router.currentRoute.value
  // Before navigating: keepLocaleOnBack sends every address that is not in this language to it.
  setLocale(code)
  await router.replace({ path: pathInLocale(path, code), query, hash })
}
