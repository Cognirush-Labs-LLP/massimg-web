import { useHead } from '@unhead/vue'
import { useRoute } from 'vue-router'
import { buildRouteSeo } from './buildRouteSeo'
import { extractFaqEntries } from '@/app/content/extractFaqEntries'
import { contentLocale, loadRawContent, type ContentPageId } from '@/app/content/content'
import { defaultLocale, supportedLocales } from '@/config/site'
import { getLocale, isRtl } from '@/i18n/locale'
import { localeFromPath, pathInLocale } from '@/i18n/localePaths'
import { t, type MessageKey } from '@/i18n/t'

/**
 * The address search engines should list a page under, and its translations: the page in every
 * language it is written in, plus the one for readers of any other (`x-default`). A page with no
 * translation shows the English text (R-S5), so it names the English page as the original and is no
 * translation of it; listed on its own it would be a copy.
 */
function addressesOf(
  path: string,
  page: ContentPageId | undefined,
): { path: string; alternates: { hreflang: string; path: string }[] } {
  const isWrittenIn = (code: string) => page === undefined || contentLocale(code, page) === code

  if (!isWrittenIn(localeFromPath(path))) {
    return { path: pathInLocale(path, defaultLocale), alternates: [] }
  }
  const written = supportedLocales.filter(({ code }) => isWrittenIn(code))
  if (written.length < 2) {
    return { path, alternates: [] }
  }
  return {
    path,
    alternates: [
      ...written.map(({ code }) => ({ hreflang: code, path: pathInLocale(path, code) })),
      { hreflang: 'x-default', path: pathInLocale(path, defaultLocale) },
    ],
  }
}

/**
 * Mounted once (SiteShell.vue), not per page component, so every route sets its title,
 * description, canonical, Open Graph/Twitter and structured data through this one mechanism
 * (Technical Design §12.5) instead of five near-identical per-page calls. Reads titleKey/
 * descriptionKey/isApp/isFaq/contentPage/noindex from the current route's meta, set by `src/app/router.ts`.
 * Also sets <html lang> and <html dir>, so both are right in the prerendered file.
 */
export function useRouteSeo(): void {
  const route = useRoute()

  useHead(() =>
    buildRouteSeo({
      lang: getLocale(),
      dir: isRtl() ? 'rtl' : 'ltr',
      ...addressesOf(route.path, route.meta.contentPage as ContentPageId | undefined),
      title: t(route.meta.titleKey as MessageKey),
      description: t(route.meta.descriptionKey as MessageKey),
      isApp: route.meta.isApp === true,
      noindex: route.meta.noindex === true,
      faqEntries:
        route.meta.isFaq === true
          ? extractFaqEntries(loadRawContent(getLocale(), 'faq'))
          : undefined,
    }),
  )
}
