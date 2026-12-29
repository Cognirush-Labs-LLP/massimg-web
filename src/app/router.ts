import type { RouteRecordRaw, RouteRecordSingleView } from 'vue-router'
import { supportedLocales } from '@/config/site'
import { localePrefix, localizedRouteName } from '@/i18n/localePaths'
import type { MessageKey } from '@/i18n/t'
import type { ContentPageId } from './content/content'
import ToolPage from './ToolPage.vue'
import FaqPage from './FaqPage.vue'
import PrivacyPage from './PrivacyPage.vue'
import TermsPage from './TermsPage.vue'
import CreditsPage from './credits/CreditsPage.vue'
import DesktopPage from './DesktopPage.vue'
import NotFoundPage from './NotFoundPage.vue'

// One entry per logical page, locale-agnostic.
interface PageRoute {
  /** No leading slash. '' means the site root. */
  path: string
  name: string
  component: RouteRecordSingleView['component']
  /**
   * True only for the tool page. Read by SiteShell.vue to decide between the compact
   * mobile app chrome and the regular site chrome (T43) — distinct from name-matching
   * because locale-prefixed tool routes are named `tool-<code>`, not `tool`.
   */
  isApp?: boolean
  /**
   * True only for the FAQ page. Read by useRouteSeo() to attach FAQPage JSON-LD (R-S7) — kept
   * as its own meta flag, the same convention as isApp, rather than name-matching across
   * locale-prefixed route names.
   */
  isFaq?: boolean
  /**
   * The markdown page shown, for pages that have one. Read by useRouteSeo() to tell a translated page
   * from one that falls back to English (R-S5).
   */
  contentPage?: ContentPageId
  /**
   * Per-route title and meta description (R-S6, Technical Design §12.5). Message keys, not
   * text: this module is evaluated once, before any locale is known, so useRouteSeo() translates
   * them when the page renders.
   */
  titleKey: MessageKey
  descriptionKey: MessageKey
}

const pages: PageRoute[] = [
  {
    path: '',
    name: 'tool',
    component: ToolPage,
    isApp: true,
    titleKey: 'site.seo.tool.title',
    descriptionKey: 'site.seo.tool.description',
  },
  {
    path: 'faq',
    name: 'faq',
    component: FaqPage,
    isFaq: true,
    contentPage: 'faq',
    titleKey: 'site.seo.faq.title',
    descriptionKey: 'site.seo.faq.description',
  },
  {
    path: 'privacy',
    name: 'privacy',
    component: PrivacyPage,
    contentPage: 'privacy',
    titleKey: 'site.seo.privacy.title',
    descriptionKey: 'site.seo.privacy.description',
  },
  {
    path: 'terms',
    name: 'terms',
    component: TermsPage,
    contentPage: 'terms',
    titleKey: 'site.seo.terms.title',
    descriptionKey: 'site.seo.terms.description',
  },
  {
    // Generated from 3rd_party_licenses/components.json rather than markdown, so it is not a
    // content page and takes no locale fallback (T49, R-V4).
    path: 'credits',
    name: 'credits',
    component: CreditsPage,
    titleKey: 'site.seo.credits.title',
    descriptionKey: 'site.seo.credits.description',
  },
  {
    path: 'desktop',
    name: 'desktop',
    component: DesktopPage,
    contentPage: 'desktop',
    titleKey: 'site.seo.desktop.title',
    descriptionKey: 'site.seo.desktop.description',
  },
]

/**
 * Expands `pages` into one route per supported locale. The default locale is unprefixed
 * (`/`); every other locale gets a `/<code>/...` prefix (Technical Design §11/§12.2 — the
 * canonical URL is the bare domain).
 */
function expandLocales(list: PageRoute[]): RouteRecordRaw[] {
  return supportedLocales.flatMap(({ code }) => {
    return list.map(
      ({ path, name, component, isApp, isFaq, contentPage, titleKey, descriptionKey }) => ({
        path: `${localePrefix(code)}/${path}`,
        name: localizedRouteName(name, code),
        component,
        meta: {
          isApp: isApp === true,
          isFaq: isFaq === true,
          contentPage,
          titleKey,
          descriptionKey,
        },
      }),
    )
  })
}

// Any address that is not a page above. The server answers such requests with the prerendered
// 404.html (see public/.htaccess), and this record is what makes the client render the same
// page for the address the browser is actually on. One record serves every locale prefix, and the
// page takes its language from the address like any other. `noindex` keeps it out of search
// results and drops its canonical URL (see buildRouteSeo.ts).
const notFoundRoute: RouteRecordRaw = {
  path: '/:pathMatch(.*)*',
  name: 'not-found',
  component: NotFoundPage,
  meta: {
    isApp: false,
    isFaq: false,
    noindex: true,
    titleKey: 'site.seo.notFound.title',
    descriptionKey: 'site.seo.notFound.description',
  },
}

export const routes: RouteRecordRaw[] = [...expandLocales(pages), notFoundRoute]
