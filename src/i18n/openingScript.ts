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
  // as "ja-JP" and "zh-CN", so languages are compared by language and script: maximize() makes
  // "zh-CN" zh-Hans and "zh-TW" zh-Hant, which is not the same writing. It throws on a malformed tag.
  return `(function () {
  var codes = ${codes}
  var here = location.pathname.split('/')[1]
  if (here !== ${byDefault} && codes.indexOf(here) >= 0) return
  var chosen
  try { chosen = localStorage.getItem('${LANGUAGE_STORAGE_KEY}') } catch (error) {}
  if (codes.indexOf(chosen) < 0) {
    var written = function (tag) {
      try {
        var full = new Intl.Locale(tag).maximize()
        return full.language + '-' + full.script
      } catch (error) {}
    }
    var ours = codes.map(written)
    chosen = (navigator.languages || []).map(function (tag) {
      return codes[ours.indexOf(written(tag))]
    }).filter(Boolean)[0]
  }
  if (chosen && chosen !== ${byDefault}) {
    location.replace('/' + chosen + location.pathname + location.search + location.hash)
  }
})()`
}
