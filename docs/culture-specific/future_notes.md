# Numbers and file names: still open

Found in the review of 2026-12-24 and not fixed. `README.md` in this folder has what is done.

## Before the first European language

- **Plural forms.** `t()` has one text per key, so English already shows "1 images". Polish and
  Russian need three or four forms, and in French and Spanish words such as "failed" change too.
  `Intl.PluralRules` tells which form a number needs.
- **Units.** `KB` and `MB` are fixed in `src/domain/sizes.ts` and `SidePanelQuality.vue`. French uses
  `Ko` and `Mo`, Russian `КБ` and `МБ`.
- **Percent.** The zoom figure in `EditToolbar.vue` has a fixed `%`. German and French write `50 %`.
  Every other percentage is in the translated text.
- **Longer text.** The test language only mirrors the layout. Nothing tests text longer than the
  English, and German is often about a third longer.

## Smaller

- **Zoom reset in Preview.** Shift+0 is recognized by the `)` it types on a US keyboard. On a German
  keyboard it types `=`, which zooms in.
- **Norwegian.** A browser may ask for `no` or `nb`. The opening script treats them as two languages.
- **Review sheet.** `scripts/translation-sheet.mjs` separates columns with commas. Excel with European
  settings expects semicolons and may show one column. Importing the file, instead of opening it,
  should avoid that. Not tested.
