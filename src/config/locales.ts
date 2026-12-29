// The languages the site is available in. Kept apart from ./site.ts, which re-exports all of this,
// because vite.config.ts reads it too and cannot load a module that uses `import.meta.env`.

// Read docs/lang/README.md before adding a language. An entry here publishes it: its pages are
// routed under /<code>/ and listed in the sitemap, visitors whose browser asks for it are sent to
// it, and it appears in the language menu. The compiler then asks for its messages in src/i18n/t.ts.
// Pages in content/<code>/ are optional, and any that is missing shows the default locale's text.
const locales = [
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'zh-Hans', label: '简体中文' },
  { code: 'ru', label: 'Русский' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'pt-BR', label: 'Português (Brasil)' },
  { code: 'es', label: 'Español' },
] as const

export type SiteLocaleCode = (typeof locales)[number]['code']

export interface SiteLocale {
  /** BCP 47 language tag. Also the directory name under src/i18n/ and content/. */
  code: SiteLocaleCode
  /** The language's name in that language, as the language menu shows it. */
  label: string
}

export const supportedLocales: readonly SiteLocale[] = locales

export const defaultLocale: SiteLocaleCode = 'en'
