# Numbers and file names across languages

People write numbers differently, and computers compare file names differently. This page records how
the app handles both, and why, so that a later change does not undo it by accident. What is still open
is in `future_notes.md`. Translated text is covered in `docs/lang/README.md`.

The rules come from a review on 2026-12-24, before the first European language was added.

## Numbers on screen

Numbers follow the **interface language**, not the browser's. A German visitor using the English
interface sees `12.33 MB`; the German interface shows `12,33 MB`.

- Components use `formatSize` and `formatMegapixels` from `src/i18n/numbers.ts`.
- The units are `KB`, `MB` and `GB` in every language, decided on 2026-12-27, to match the Windows
  app. People who work with images know them, even where the language has its own, such as `МБ` in
  Russian or `Mo` in French.
- The space before the unit is non-breaking, so that a line never ends between the two.
- A percentage is always a translated text, never a number and `%` in the code: French,
  German and Spanish write `50 %`, Portuguese `50%`.
- Do not call `Intl.NumberFormat` without a locale. It then uses the browser's language, which put
  German commas, and even Arabic digits, into English and Japanese text.
- The report is different on purpose: always English, with a decimal point (R-L3).

## Numbers people type

The maximum file size field accepts a comma or a period in every language, because people type what
their keyboard and habits give them. `src/domain/numberInput.ts` decides what it means:

| Typed | English | German | Rule |
| --- | --- | --- | --- |
| `0,5` or `0.5` | 0.5 | 0.5 | A single mark is the decimal mark |
| `1,500` | 1500 | 1.5 | The other language's mark before exactly three digits separates thousands |
| `1.500` | 1.5 | 1500 | The same rule |
| `0,125` | 0.125 | 0.125 | Not after a leading zero |
| `1.234,5` | 1234.5 | 1234.5 | With both marks, the last one is the decimal mark |
| `５００` | 500 | 500 | Full-width digits count as digits |

The pixel fields take whole numbers. They ignore both marks and accept full-width digits.

Things that look removable but are not:

- The size field is bound to its text, not to the number. Vue writes the bound value back on every
  render, and a number cannot say `1.`, so typing `1.5` used to give 15.
- The size field and the batch pixel fields wait for `compositionend`. Rewriting a field while a
  Japanese or Chinese input method is still composing breaks off what the person is typing.
- The Edit width and height fields apply a number only on Enter or on leaving the field. Applied on
  every key, the `3` of `300` became the minimum of 16, and the result was 1600.

## File names

Names count as the same when they differ only in upper and lower case, or only in how an accented
letter is stored (`é` can be one character, or `e` and an accent). Folder names too. The second file
gets a number: `Foto.jpg`, `foto-1.jpg`. The names keep their own spelling.

Without this, Windows and macOS put both files in the same place when the ZIP is extracted, and one is
lost without a message. In the review, a ZIP of seven files gave five on macOS.

## Checked, and needs nothing

- Accented, Polish and Japanese names in the ZIP. They are stored as UTF-8 and marked as such.
- The report's date, which is always `2026-12-24 14:05:09`.
- Upper and lower case of format names and extensions. Turkish has its own rules for the letter i, but
  the code uses functions that ignore the language.
- Sorting. Images stay in the order they were added.

Tested on macOS in Chromium, Firefox and WebKit. Extracting on Windows was not tested.
