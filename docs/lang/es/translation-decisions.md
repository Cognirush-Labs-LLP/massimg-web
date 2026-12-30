# Spanish: translation decisions

Read this before writing or reviewing Spanish text. No native speaker has reviewed the text yet. The best
review is by two people, one from Spain and one from Latin America.

## Where the wording comes from

[Microsoft's Spanish (Neutral) style guide](https://learn.microsoft.com/en-us/globalization/reference/microsoft-style-guides),
which is written for readers in Spain and Latin America together. Its Spain and Mexico guides list words
that only work in one place. The Windows app has no Spanish text.

## One version for every country

There is one Spanish text, decided on 2026-12-29, and every Spanish browser opens it. Dialects differ mostly
in speech. The few words that differ in an app like this one can be avoided:

| Topic | Write | Not |
| --- | --- | --- |
| Computer | PC without an article, `PC o Mac`, or equipo | ordenador (Spain), computadora, computador (Latin America) |
| Phone | teléfono | móvil (Spain), celular (Latin America) |
| File | archivo | fichero (Spain) |
| Add | agregar | añadir. Both are understood; use one. |
| Default | predeterminado | por defecto |
| Error | error | fallo |
| Several people | avoid it | vosotros (Spain), ustedes |
| Take, pick up | seleccionar, elegir | coger, which is rude in much of Latin America |

Decimals have a comma, `12,33 MB`, as in Spain and most of South America. Mexico writes `12.33`. The
size field accepts both.

Something that has just happened takes the simple past, `No se pudo...`, `El navegador bloqueó...`, as in the
guide. Spain often says `no se ha podido`, but both are understood there.

## Numbers

The noun changes with the number: 1 imagen, 2 imágenes. The app has one text per message, so put the number
**after** the noun: `Imágenes: {count}`, `todas las imágenes ({count})`. A number that is always above 1, such
as an animation's frames, can stand before it.

Do not write `imagen(es)`. Check a new text with 0, 1 and 2.

A four-digit number has no mark: 2000 archivos.

## Spaces and quotation marks

- Units and `%` have a **non-breaking** space (U+00A0) before them: `100 MB`, `94 %`. The one before `%` is the
  Spanish Academy's rule. With an ordinary space the line can break there. The two look the same in most
  editors. `src/i18n/i18n-consistency.spec.ts` checks this in the messages and the pages.
- Quotation marks are `“` and `”`, as in Microsoft's guide, not `« »`.
- Questions have both marks: `¿Salir sin descargar?`

## Gender

An image is feminine and a file is masculine: `Comprimida`, `Omitidas`, `el archivo ... dañado`. Do not make a
word agree with `{filename}` or `{name}` directly. Write `{filename}: imagen demasiado grande`.

Do not assume the visitor's gender. Bienvenido and `para estar seguro` are examples of words to avoid.

## Tamaño

_Tamaño_ can mean file size or width × height. Here:

- File size: `tamaño`.
- Width and height: `dimensiones`. To change them: `redimensionar`, or `reducir` when they only shrink.

`Una imagen más pequeña` is fine where either would help.

## Terms

| English | Spanish | Reason |
| --- | --- | --- |
| Selected images | Selección | The count beside it already says Imágenes. |
| Compress, Compressed | Comprimir, Comprimida | |
| Quality, Format | Calidad, Formato | |
| Size (the limit) | Tamaño máx. | Tamaño del archivo would take two lines in the button. |
| Dimension | Dimensiones | See “Tamaño”. |
| Original size | Dimensiones originales | See “Tamaño”. |
| LOW, MED, HIGH | Baja, Media, Alta | |
| Don't change (format) | No cambiar | |
| Fit within long edge | Lado mayor máx. | |
| Fixed width, Fixed height | Ancho fijo, Alto fijo | |
| Original kept | Original conservado | |
| Lossless | sin pérdida | |
| Edit, Edited | Editar, Editada | |
| Edit changes | Seguir editando | |
| Remove, Clear | Quitar, Quitar todas | Eliminar sounds as if the file is deleted. |
| Rotate left, Rotate right | Girar a la izquierda, Girar a la derecha | |
| Crop, crop area | recortar, recorte, área de recorte | |
| Free (any shape) | Libre | |
| Fit | Ajustar | |
| Preview | Vista previa | |
| Background | Fondo | |
| Succeeded, Failed | Correctas, Con error | The guide says to avoid fallo. |
| Skipped, Pending | Omitidas, Restantes | |
| Frame | fotograma | On the small label: Solo 1.er fotograma. |
| Still image | imagen fija | |
| Options, Additional options | Opciones, Más opciones | |
| Hide faces | Ocultar rostros | |
| (animated images not supported) | (excepto animaciones) | It must fit on one line beside “Hide faces”. |
| Blur face, Draw smiley | Desenfocar, Cubrir con emoji | |
| Camera RAW file | archivo RAW de cámara | |
| Download, Share | Descargar, Compartir | The words phones use |
| Upload | subir | |
| Clear temporary data | Borrar datos temporales | |
| Batch | lote | |
| Supported (a format or file) | compatible, admite | |
| Desktop app | aplicación de escritorio | In the links: Versión de escritorio. |
| Privacy, Terms | Privacidad, Términos | |
| FAQ, Credits | FAQ, Créditos | The page's heading is Preguntas frecuentes. |

These stay as they are: Mass Image Compressor, iCompress, format names, KB, MB, GB, ZIP, HD, FHD, 2K, 4K, IG,
Live Photo, pull request and GNU AGPL v3. Open source is código abierto.

## Style

- Tú, as in Microsoft's products for home users, left out where the meaning is clear. Few possessives: las
  imágenes, not always tus imágenes.
- Aplicación, not app or programa.
- Buttons are infinitives: Descargar. Instructions use tú: `Selecciona “Descargar”`, for press, click and tap.
- Short everyday words and simple tenses.
- `No se puede ...`, or `No se pudo ...` for something that failed. Do not blame the user, and no exclamation
  marks.
- `solo` has no accent. Do not use it where it could mean both “only” and “by itself”.
- `“ ”` around the name of a button or option in the interface. In the FAQ, bold without quotes, as in English.
- `...` for an ellipsis.
- Only the first word of a button or heading has a capital. Capitals keep their accents.
- Lower case after a colon, also after a file name.
- No dash in a sentence: use a comma, a colon or a new sentence. Page titles have `–` before the app's name, or
  after it on the main page.

## Where we differ from Microsoft's guide

The guide was read in December 2026, except its parts on shortcut keys and video narration. These differences
are on purpose:

| Microsoft's guide | We use | Reason |
| --- | --- | --- |
| Error en ... for “... failed” | No se pudo ... | The guide allows both, and it says what did not work. |
| explorador | navegador | The everyday word in every country. |

## Pages

- `content/es/faq.md` was translated from the English FAQ as it was when Spanish was added. To see what has
  changed since, find the commit that added the file with
  `git log --diff-filter=A --format=%h -- content/es/faq.md`, then run
  `git diff <commit> -- content/en/faq.md`.
- It has the same questions, in the same order, as English. A question ends in `?` on its own line, or the
  search data drops it.
- `content/es/desktop.md`: keep the column headings of the table short, and avoid long words in it. A table
  cannot get narrower than its longest words, and the page would scroll sideways on phones.
