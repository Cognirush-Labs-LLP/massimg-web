#!/usr/bin/env node
// Writes the interface text of one language to a CSV file that a translator or reviewer can open in
// a spreadsheet: every key with its English text, the translation and the note from context.json.
// A language with no messages.json yet gets an empty Translation column (docs/lang/README.md).
//
//   node scripts/translation-sheet.mjs ja ~/Desktop/ja.csv

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [language, output] = process.argv.slice(2)
if (!/^[a-z]{2,3}(-[A-Za-z0-9]+)*$/.test(language ?? '') || !output) {
  console.error('Usage: node scripts/translation-sheet.mjs <language code> <output.csv>')
  process.exit(1)
}

const i18n = join(import.meta.dirname, '..', 'src', 'i18n')
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'))

const english = readJson(join(i18n, 'en', 'messages.json'))
const notes = readJson(join(i18n, 'context.json'))
const translationPath = join(i18n, language, 'messages.json')
const translation = existsSync(translationPath) ? readJson(translationPath) : {}

const rows = [
  ['Key', 'English', 'Translation', 'Verified by human', 'Notes'],
  ...Object.keys(english).map((key) => [
    key,
    english[key],
    translation[key] ?? '',
    'no',
    notes[key],
  ]),
]

const cell = (text) => (/[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text)
// Excel reads a CSV file as UTF-8 only when it starts with a byte order mark.
writeFileSync(output, `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`)
console.log(`${rows.length - 1} texts written to ${output}`)
