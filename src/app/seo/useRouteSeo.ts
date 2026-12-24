import { useHead } from '@unhead/vue'
import { useRoute } from 'vue-router'
import { buildRouteSeo } from './buildRouteSeo'
import { extractFaqEntries } from '@/app/content/extractFaqEntries'
import { loadRawContent } from '@/app/content/content'
import { defaultLocale, supportedLocales } from '@/config/site'
import { getLocale, isRtl } from '@/i18n/locale'
import { pathInLocale } from '@/i18n/localePaths'
import { t, type MessageKey } from '@/i18n/t'

/** This page in every published language, plus the one for readers of any other (`x-default`). */
function alternatesOf(path: string): { hreflang: string; path: string }[] {
  if (supportedLocales.length < 2) {
    return []
  }
  return [
    ...supportedLocales.map(({ code }) => ({ hreflang: code, path: pathInLocale(path, code) })),
    { hreflang: 'x-default', path: pathInLocale(path, defaultLocale) },
  ]
}

/**
 * Mounted once (SiteShell.vue), not per page component, so every route sets its title,
 * description, canonical, Open Graph/Twitter and structured data through this one mechanism
 * (Technical Design §12.5) instead of five near-identical per-page calls. Reads titleKey/
 * descriptionKey/isApp/isFaq/noindex from the current route's meta, set by `src/app/router.ts`.
 * Also sets <html lang> and <html dir>, so both are right in the prerendered file.
 */
export function useRouteSeo(): void {
  const route = useRoute()

  useHead(() =>
    buildRouteSeo({
      lang: getLocale(),
      dir: isRtl() ? 'rtl' : 'ltr',
      alternates: alternatesOf(route.path),
      path: route.path,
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
