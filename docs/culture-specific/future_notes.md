# Numbers and file names: still open

Found in the review of 2026-12-24 and not fixed. `README.md` in this folder has what is done.

## For more European languages

- **Plural forms.** `t()` has one text per key, so English shows "1 images". Russian avoids the
  problem by putting the number after the noun (`docs/lang/ru/translation-decisions.md`), and other
  languages can do the same. If one cannot, `Intl.PluralRules` tells which form a number needs.
- **Percent.** The zoom figure in `EditToolbar.vue` has a fixed `%`. German and French write `50 %`.
  Russian does without the space, as the Windows app does.
  Every other percentage is in the translated text.
- **Longer text.** Nothing tests text longer than the English automatically. Russian was checked by
  eye. Its short texts are about 30% longer than English, and German is often longer still.

## Smaller

- **Zoom reset in Preview.** Shift+0 is recognized by the `)` it types on a US keyboard. On a German
  keyboard it types `=`, which zooms in.
- **Norwegian.** A browser may ask for `no` or `nb`. The opening script treats them as two languages.
- **Review sheet.** `scripts/translation-sheet.mjs` separates columns with commas. Excel with European
  settings expects semicolons and may show one column. Importing the file, instead of opening it,
  should avoid that. Not tested.
