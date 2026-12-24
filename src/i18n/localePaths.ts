import { defaultLocale, supportedLocales, type SiteLocaleCode } from '@/config/site'
import type { Router } from 'vue-router'
import { currentLocale, setLocale, type LocaleCode } from './locale'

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

/**
 * The route name of `page` in a locale. A locale that has no routes, such as the test-only
 * 'pseudo' one, gets the default locale's name: RouterLink throws on a name that does not exist.
 */
export function localizedRouteName(page: string, code: LocaleCode = currentLocale.value): string {
  const published: readonly LocaleCode[] = supportedLocales.map((locale) => locale.code)
  return code !== defaultLocale && published.includes(code) ? `${page}-${code}` : page
}

/** Makes the interface language follow the address, on the client and in the prerender pass. */
export function followRouteLocale(router: Router): void {
  router.afterEach((to, _from, failure) => {
    if (!failure) {
      setLocale(localeFromPath(to.path))
    }
  })
}
