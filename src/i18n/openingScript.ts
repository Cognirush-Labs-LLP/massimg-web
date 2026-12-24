import { defaultLocale, supportedLocales } from '../config/locales'

/** The `localStorage` key holding the language the visitor chose from the language menu. */
export const LANGUAGE_STORAGE_KEY = 'icompress-language'

/**
 * The script that opens a page in the visitor's language: the one they chose before, or else the
 * first in the browser's list that the site has. vite.config.ts puts it inline at the top of
 * <head>, because any later the prerendered English page would be drawn first.
 *
 * It acts only on addresses without a language prefix. Those are the English ones, but they are also
 * what people type and share, so they cannot mean "English on purpose". `/ja/faq` always opens in
 * Japanese and does not change the saved choice.
 */
export function openingScript(): string {
  const codes = JSON.stringify(supportedLocales.map(({ code }) => code))
  const byDefault = JSON.stringify(defaultLocale)
  // Reading localStorage throws where the browser blocks site data. A browser's list holds tags such
  // as "ja-JP", which match a language by their first part.
  return `(function () {
  var codes = ${codes}
  var here = location.pathname.split('/')[1]
  if (here !== ${byDefault} && codes.indexOf(here) >= 0) return
  var chosen
  try { chosen = localStorage.getItem('${LANGUAGE_STORAGE_KEY}') } catch (error) {}
  if (codes.indexOf(chosen) < 0) {
    chosen = (navigator.languages || []).map(function (tag) {
      return tag.toLowerCase().split('-')[0]
    }).filter(function (tag) { return codes.indexOf(tag) >= 0 })[0]
  }
  if (chosen && chosen !== ${byDefault}) {
    location.replace('/' + chosen + location.pathname + location.search + location.hash)
  }
})()`
}
