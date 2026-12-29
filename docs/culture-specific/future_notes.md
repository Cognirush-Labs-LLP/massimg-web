# Numbers and file names: still open

Found in the review of 2026-12-24 and not fixed. `README.md` in this folder has what is done.

## For more European languages

- **Plural forms.** `t()` has one text per key, so English shows "1 images". Russian, French,
  German, Portuguese and Spanish avoid the problem by putting the number after the noun
  (`docs/lang/ru/translation-decisions.md`), and other languages can do the same. If one
  cannot, `Intl.PluralRules` tells which form a number needs.
- **Longer text.** Nothing tests text longer than the English automatically. Russian,
  French, German, Portuguese and Spanish were checked by eye. Russian short texts are about 30%
  longer than English.

## Smaller

- **Norwegian.** A browser may ask for `no` or `nb`. The opening script treats them as two languages.
- **Review sheet.** `scripts/translation-sheet.mjs` separates columns with commas. Excel with European
  settings expects semicolons and may show one column. Importing the file, instead of opening it,
  should avoid that. Not tested.
