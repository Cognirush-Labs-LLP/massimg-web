# German: translation decisions

Read this before writing or reviewing German text. No native speaker has reviewed the text yet.

## Where the wording comes from

1. The [Windows app's German text](https://github.com/Cognirush-Labs-LLP/icompress-win/blob/main/MIC_Source/miCompressor/lang/German_de.csv),
   so that both apps use the same words. No person has checked it either, so do not take it as proof
   that a wording is good.
2. [Microsoft's German style guide](https://learn.microsoft.com/en-us/globalization/reference/microsoft-style-guides).

Use other wording where the same English means something else in this app. The table marks those.

There is one German for every country. Swiss readers write ss for ß and a decimal point, but both ways
are understood.

## Numbers

The noun changes with the number: 1 Bild, 2 Bilder. The app has one text per message, so put the number
**after** the noun: `Bilder: {count}`, `alle Bilder ({count})`. A number that is always above 1, such as
an animation's frames, can stand before it.

Do not write `Bild(er)`. Check a new text with 0, 1 and 2.

Write limits in the pages the German way: 2.000 Dateien, 5,5 GB.

## Spaces and quotation marks

`%` has a **non-breaking** space (U+00A0) before it: `94 %`. So do units (`100 MB`, `{cap} Megapixel`), and
`z. B.` has one inside. With an ordinary space the line can break there. The two look the same in most
editors.

Quotation marks are `„` and `“`. The closing mark is not `”` or `"`.

`src/i18n/i18n-consistency.spec.ts` checks all of this in the messages and the pages.

## Größe

_Größe_ means both file size and width × height, and the Windows app uses it for both. Here:

- File size: `Dateigröße`.
- Width and height: `Abmessungen`. To change them: `skalieren`, or `verkleinern` when they only shrink.

## Terms

| English | German | Source and reason |
| --- | --- | --- |
| Selected images | Auswahl | Ours. The count beside it already says Bilder. |
| Quality, Format | Qualität, Format | Windows |
| Size (the limit) | Dateigröße | Windows |
| Dimension | Abmessungen | Windows, in its messages. See “Größe”. |
| Original size | Originalabmessungen | Ours. Originalgröße is a file size in the Windows app. |
| LOW, MED, HIGH | Niedrig, Mittel, Hoch | Windows |
| Don't change (format) | Unverändert | Windows |
| Fit within long edge | Max. längste Seite | Windows |
| Fixed width, Fixed height | Feste Breite, Feste Höhe | Windows |
| Original, Compressed | Original, Komprimiert | Windows |
| Original kept | Original beibehalten | Ours |
| Edit, Edited | Bearbeiten, Bearbeitet | Windows |
| Edit changes | Weiter bearbeiten | Ours |
| Remove edit | Bearbeitung entfernen | Windows |
| Apply | Übernehmen | Ours. The usual word for keeping changes. |
| Rotate left, Rotate right | Nach links drehen, Nach rechts drehen | Windows |
| Crop, crop area | zuschneiden, Zuschnitt, Zuschnittrahmen | Windows |
| Free (any shape) | Frei | Windows |
| Fit | Einpassen | Windows |
| Background | Hintergrund | Windows |
| Failed, Skipped, Processed | Fehlgeschlagen, Übersprungen, Verarbeitet | Windows |
| Clear | Alle entfernen | Windows “Remove All”. Löschen would sound as if the files are deleted. |
| Frame | Einzelbild | Ours. On the small label: Nur 1. Bild. |
| Options | Optionen | Ours |
| Hide (the settings) | Ausblenden | Windows “Hide Filters” |
| Additional options | Weitere Optionen | Ours |
| Hide faces | Gesichter verbergen | Ours. _Unkenntlich machen_ is more usual, but takes two lines. The FAQ uses it to explain. |
| (animated images not supported) | (außer Animationen) | Ours. Anything longer takes two lines beside “Hide faces”. |
| Blur face, Draw smiley | Weichzeichnen, Smiley einfügen | Ours |
| Camera RAW file | RAW-Datei | Ours |
| Download, Share, Upload | Herunterladen, Teilen, hochladen | The words phones use |
| Batch | viele Bilder, diese Bilder | Ours. Stapel is less clear in a sentence. |
| Limit | Limit | Windows |
| Desktop app | Desktop-App | Ours |
| Privacy | Datenschutz | Windows |
| Terms | Nutzungsbedingungen | Ours. AGB, in the Windows app, are terms for doing business. |
| FAQ, Credits | FAQ, Credits | Ours |

These stay as they are: Mass Image Compressor, iCompress, format names, KB, MB, GB, ZIP, HD, FHD,
2K, 4K, IG, Live Photo, Open Source, Pull Request and GNU AGPL v3.

## Style

- Sie. Write Ihr only where it matters whose it is.
- App, never Anwendung or Programm.
- `Wählen Sie „Teilen“` for press, click and tap. To choose a file: auswählen.
- möglicherweise or kann for “may”, not eventuell.
- `... konnte nicht ... werden` for something that failed. Do not blame the user, and no exclamation marks.
- `„ “` around the name of a button or option in the interface. In the FAQ, bold without quotes, as in
  English.
- `...` for an ellipsis.
- Link the parts of a long or mixed compound with hyphens: Open-Source-Tool, JPEG-2000-Dateien.
- A comma before um ... zu, and before und or oder between two full sentences.
- No dash in a sentence: use a comma, a colon or a new sentence. Page titles have `–` before or after
  the app's name.
- After a colon, a capital if a full sentence follows.

## Where we differ from Microsoft's guide

The guide was read in full in December 2026. These differences are on purpose:

| Microsoft's guide | We use | Reason |
| --- | --- | --- |
| `…` as one character | `...` | The Windows app does. |
| Non-breaking spaces only where English has them | Before `%` and units | Otherwise the line can break inside `94 %`. |
| Fehler bei..., not fehlgeschlagen | Fehlgeschlagen | The Windows app does, and the word stands alone as a label here. |

## Pages

- `content/de/faq.md` was translated from the English FAQ as it was when German was added. To see what
  has changed since, find the commit that added the file with
  `git log --diff-filter=A --format=%h -- content/de/faq.md`, then run
  `git diff <commit> -- content/en/faq.md`.
- It has the same questions, in the same order, as English. A question ends in `?` on its own line, or
  the search data drops it.
- `content/de/desktop.md`: keep the column headings of the table short, and avoid long words in it. A
  table cannot get narrower than its longest words, and the page would scroll sideways on phones.
