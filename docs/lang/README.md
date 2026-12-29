# Languages

| File | Read it when |
| --- | --- |
| `future_notes.md` | You are about to deploy a new language. It lists what is still open. |
| `ja/translation-decisions.md` | You write or review Japanese text. |
| `zh-Hans/translation-decisions.md` | You write or review Simplified Chinese text. |
| `ru/translation-decisions.md` | You write or review Russian text. |
| `fr/translation-decisions.md` | You write or review French text. |
| `de/translation-decisions.md` | You write or review German text. |
| `pt-BR/translation-decisions.md` | You write or review Brazilian Portuguese text. |
| `es/translation-decisions.md` | You write or review Spanish text. |

| Language | Interface | FAQ, Desktop page | Privacy, Terms | Reviewed by a native speaker |
| --- | --- | --- | --- | --- |
| English | Source | Source | Source | |
| Japanese | Complete | Complete | English, on purpose | No |
| Simplified Chinese | Complete | Complete | English, on purpose | No |
| Russian | Complete | Complete | English, on purpose | No |
| French | Complete | Complete | English, on purpose | No |
| German | Complete | Complete | English, on purpose | No |
| Brazilian Portuguese | Complete | Complete | English, on purpose | No |
| Spanish | Complete | Complete | English, on purpose | No |

## Where the text is

- `src/i18n/<language>/messages.json`: the interface text, one entry per key.
- `src/i18n/context.json`: one note per key, in English, shared by all languages.
- `content/<language>/`: the public pages.

A language is available when it is listed in `src/config/locales.ts`. The next deployment then makes
it public. Do not import the messages of a language that is not listed, and do not leave its pages in
`content/`: every visitor would download them.

## Which language a page opens in

1. An address with a language prefix (`/ja/faq`) opens in that language.
2. Otherwise, the language the visitor chose before.
3. Otherwise, the first language in the browser's list that we have. Websites see this list, not the
   system setting; the two usually match.
4. Otherwise, English.

A browser's language matches one of ours when both the language and the script are the same. So
`ja-JP` opens Japanese, and `zh-CN`, `zh-SG` and plain `zh` open Simplified Chinese. `zh-TW`, `zh-HK`
and `zh-MO` ask for Traditional Chinese, which we do not have, so they do **not** get Simplified: the
next language in the list is tried. In the same way, Ukrainian, Belarusian and Kazakh browsers do not
get Russian. Every French browser, such as `fr-CA`, opens French, and every German one, such as
`de-AT`, opens German. `pt-PT` opens Brazilian Portuguese, which its readers understand. Every Spanish
browser, such as `es-MX` or `es-419`, opens the one Spanish text, which is written for all countries.

English addresses have no prefix, so they cannot mean "English on purpose". A Japanese visitor who
opens a shared `/faq` link gets `/ja/faq` unless they have chosen English.

The language menu is the last item in **Additional options**. The FAQ, Privacy and other pages have a
row of links in their footer instead, because search engines follow links and cannot use a menu. The
tool's own footer has neither: it would add a row and shrink the stage. Only the menu and those links
save a choice, in `localStorage`; opening a `/ja/` address does not.

A page with no translation, such as `/ja/privacy`, shows the English text. It names the English page as
its canonical address and is left out of the sitemap and the `hreflang` links, or search engines would
see copies. Adding its file to `content/<language>/` undoes all of that at the next build.

Things that look removable but are not:

- `src/i18n/openingScript.ts` is an inline script at the top of `<head>`. Run any later, the
  prerendered English page shows first.
- `switchLocale` saves the choice before anything else. Otherwise a Japanese browser that asks for
  English is sent back to Japanese on the next visit.
- `switchLocale` changes the address without reloading, so loaded images stay loaded.
- `keepLocaleOnBack`: history entries made before a change still hold the old address, so without it
  the Back button would undo the change.
- `localStorage` can throw, and Safari deletes it after seven days of browsing without a visit to the
  site. The browser's language applies again.

## Adding or changing interface text

1. Change the English text.
2. Check that its note is still right. A note says which screen and control the text is on, what it
   means if that is unclear, what each `{placeholder}` stands for and what must stay in English.
   Add "Keep it short" where space is tight.
3. Change every translation in the same change.

`src/i18n/i18n-consistency.spec.ts` fails when a key, a note or a placeholder is missing. It cannot
tell that a translation no longer matches changed English text.

The translated FAQ is not updated with every English change. The language's own document records the
English commit it was translated from.

## Review sheet

To have a translation reviewed, or to start a new language, make a spreadsheet:

```
node scripts/translation-sheet.mjs ja <output.csv>
```

It has the same columns as the Windows app's language files: Key, English, Translation, Verified by
human and Notes. A language with no text yet gets an empty Translation column. The JSON files are the
source: copy corrections into them, and do not commit the sheet.

## Adding a language

1. Send the review sheet to a translator, or write `src/i18n/<language>/messages.json` directly.
2. Translate `content/en/faq.md` and `content/en/desktop.md`. Leave Privacy and Terms in English
   until someone qualified has reviewed a translation.
3. Add the language to `src/config/locales.ts` and `src/i18n/t.ts`, and its pages to
   `tests/e2e-site/routes.spec.ts`. The opening script ignores the country, so two languages that
   differ only by country (`pt-BR` and `pt-PT`) need a change there first.
4. Correct the two FAQ answers that list the languages, in every language ("Can I change the
   language?" and "Can I help translate the app into my language?").
5. Record the terms and style in `<language>/translation-decisions.md`, and add the language to the
   tables above.
6. There is one text per message, with no plural forms. Word every count so that it is right for any
   number, as `ru/translation-decisions.md` shows. Also read `docs/culture-specific/future_notes.md`.
7. Look at every screen at 1280, 375 and 320 pixels wide. European text is longer than English, and
   short button texts grow the most.
