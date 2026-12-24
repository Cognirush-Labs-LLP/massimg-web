# Languages: plan for the first translation

Read this before adding the first language after English. Nothing here is built yet. What exists
today (addresses, translated pages, search tags, fallback to English) is described in Technical
Design §11 and §12.4.

"Japanese" and `/ja/` stand for whichever language comes first.

## What we want

1. The app opens in the visitor's own language when we support it. Websites see the browser's
   language list (`navigator.languages`), not the system setting; the two usually match.
2. The visitor can change the language. It is the last item in **Additional options**.
3. The choice is saved in `localStorage` and used on the next visit.

## Which language a page opens in

1. An address with a language prefix (`/ja/faq`) opens in that language.
2. Otherwise, the saved choice.
3. Otherwise, the first language in the browser's list that we support.
4. Otherwise, English.

English addresses have no prefix, so they cannot mean "English on purpose". A Japanese visitor who
opens a shared `/faq` link gets `/ja/faq` unless they have chosen English.

## How to build it

This approach was prototyped with stub Japanese text on Chromium, Firefox and WebKit, and worked.

- **Choose the language in a small inline script at the top of `<head>`.** It redirects with
  `location.replace`, keeping the query and hash. Run any later, the prerendered English page shows
  first.
- **Save the choice before navigating.** Otherwise a Japanese browser that asks for English is sent
  straight back to Japanese.
- **Switch in place, without reloading**, using `router.replace`. Loaded images then stay loaded.
- **Keep Back from undoing the switch.** History entries made before it still hold the old address,
  so a `router.beforeEach` guard sends any address in another language to the chosen one, also with
  `replace`.
- **Expect `localStorage` to fail or be empty.** Reading it can throw, and Safari deletes it after
  seven days of browsing without a visit to the site. Detection then applies again.

## What to change in the existing code and documents

- `src/i18n/localePaths.ts`: `followRouteLocale` already sets the interface language from the
  address. The guard and the switch belong beside it.
- Technical Design §11 says this part is still planned.
- `content/en/privacy.md` must say that the language choice is saved on the device.
- `content/en/faq.md` says the app is only in English.
- `src/config/site.spec.ts` and `tests/e2e-site/routes.spec.ts` expect English only. They fail as
  soon as a language is added; extend them.

## Proposed, not yet decided

- **Footer link:** add one on the FAQ, Privacy and other pages, which have no Additional options.
  Leave it off the tool page: on a 375px phone it adds a second row to the tool's footer.
- **Label:** a globe icon and each language's own name ("English", "日本語"), so that someone in
  the wrong language can still find it.
- **Privacy and Terms:** leave them in English until someone qualified has reviewed a translation.
- **Review:** have a native speaker check all the text before launch.

## Japanese in particular

- Length limits in `src/i18n/context.json` count English characters, and nothing enforces them.
  Japanese characters are about twice as wide, so check buttons, chips, badges and the footer by
  eye, on a phone too.
- Uppercase styling does nothing to Japanese text, and the wide letter spacing used on headings may
  look wrong.
- The language code is `ja`. `jp` is the country.
