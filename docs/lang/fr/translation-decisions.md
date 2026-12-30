# French: translation decisions

Read this before writing or reviewing French text. No native speaker has reviewed the text yet.

## Where the wording comes from

1. The [Windows app's French text](https://github.com/Cognirush-Labs-LLP/icompress-win/blob/main/MIC_Source/miCompressor/lang/French_fr.csv),
   so that both apps use the same words. No person has checked it either, so do not take it as proof
   that a wording is good.
2. [Microsoft's French style guide](https://learn.microsoft.com/en-us/globalization/reference/microsoft-style-guides).

Use other wording where the same English means something else in this app. The table marks those.

There is one French for every country. Quebec writes no space before `?` and `!`, but both ways are
understood.

## Numbers

French uses the singular for 0 and 1: 0 image, 1 image, 2 images. The app has one text per message, so
put the number **after** the noun: `Images : {count}`, `toutes les images ({count})`. A number that is
always above 1, such as an animation's frames, can stand before it: `Cette animation compte {frames} images`.

Do not write `image(s)`. Check a new text with 0, 1 and 2.

## Spaces

`:`, `;`, `!`, `?`, `%` and `»` have a **non-breaking** space (U+00A0) before them, and `«` has one after
it. With an ordinary space the mark can end up alone on the next line. The two look the same in most
editors, so `src/i18n/i18n-consistency.spec.ts` checks the messages and the pages. There is no space
inside `16:9`.

The space between a number and its unit is non-breaking too: `100 MB`, `{cap} Mpx`.

## Taille

_Taille_ means both file size and width × height, and the Windows app uses it for both. Here:

- File size: `taille du fichier` or `taille de fichier`. For a file that takes less space: `plus léger`.
- Width and height: `dimensions`.

## Terms

| English | French | Source and reason |
| --- | --- | --- |
| Quality, Format | Qualité, Format | Windows |
| Size (the limit) | Taille du fichier | Windows |
| Dimension, Original size | Dimensions, Dimensions d'origine | Ours. See “Taille”. |
| LOW, MED, HIGH | Basse, Moyenne, Haute | Windows. They go with _qualité_. |
| Don't change (format) | Inchangé | Windows |
| Fit within long edge | Grand côté max. | Windows |
| Fixed width, Fixed height | Largeur fixe, Hauteur fixe | Windows |
| Original, Compressed | Original, Compressé | Windows |
| Original kept | Original conservé | Ours |
| Edit, Edited | Modifier, Modifiée | Windows |
| Edit changes | Modifier à nouveau | Ours |
| Remove edit | Supprimer les modifications | Windows, in the plural: it removes all of them. |
| Rotate left, Rotate right | Faire pivoter à gauche, Faire pivoter à droite | Windows |
| Crop, crop area | rogner, rognage, cadre de rognage | Windows |
| Free (any shape) | Libre | Windows |
| Fit | Ajuster | Windows |
| Background | Arrière-plan | Windows. In a button: fond, which is shorter. |
| Failed, Skipped, Processed | En échec, Ignorées, Traitées | Windows |
| Clear | Tout retirer | Windows “Remove All”. Effacer would sound as if the files are deleted. |
| Animated image | image animée | Windows |
| Frame | image | The usual word. Say `de l'animation` where it could mean a file. |
| Hide (the settings) | Masquer | Windows “Hide Filters” |
| Additional options | Options supplémentaires | Ours |
| Hide faces, Blur face, Draw smiley | Masquer les visages, Flouter, Mettre un smiley | Ours |
| Camera RAW file | fichier RAW d'appareil photo | Ours |
| Download, Share | Télécharger, Partager | The words phones use |
| Upload | envoyer | Ours. Télécharger can mean both upload and download. |
| Batch | lot | Windows |
| Desktop app | application de bureau | Ours. In the menu: Pour ordinateur. |
| Privacy, Terms | Confidentialité, Conditions | Windows for Privacy. Its CGU is less clear. |
| FAQ, Credits | FAQ, Crédits | Ours |

These stay as they are: Mass Image Compressor, iCompress, format names, KB, MB, GB, ZIP, HD, FHD,
2K, 4K, IG, Live Photo, open source, pull request and GNU AGPL v3.

## Style

- vous. Write votre only where it matters whose it is.
- application, never app or appli.
- Appuyez sur for press, click and tap.
- Impossible de... for something that failed or cannot be done. Do not blame the user, and no
  exclamation marks.
- Everyday words: pour, not afin de; quand, not lorsque.
- `« »` around the name of a button or option in the interface. In the FAQ, bold without quotes, as in
  English.
- `'` for the apostrophe and `...` for an ellipsis.
- Only the first word of a title or button has a capital. Capitals keep their accents: À.
- No dash in a sentence: use a comma, a colon or a new sentence. Page titles have `–` before the app's
  name.
- After a colon, a small letter.

## Where we differ from Microsoft's guide

The guide was read in full in December 2026. These differences are on purpose:

| Microsoft's guide | We use | Reason |
| --- | --- | --- |
| Curly apostrophe `’` | `'` | The Windows app does, and reviewers can type it. |
| `…` as one character | `...` | The Windows app does. |
| Sélectionnez, because it suits every way of input | Appuyez sur | Sélectionner and choisir already mean choosing images here. |
| Nous n'avons pas pu... | Impossible de... | The Windows app does, it is shorter, and the guide's own error messages use it. |
| No quotes around button names | `« »` | The Windows app does. Without them, `dans En échec et Ignorées` is hard to read. |
| Mo, Go | MB, GB | The Windows app does, in every language (`docs/culture-specific/README.md`). |

## Pages

- `content/fr/faq.md` was translated from the English FAQ as it was when French was added. To see what
  has changed since, find the commit that added the file with
  `git log --diff-filter=A --format=%h -- content/fr/faq.md`, then run
  `git diff <commit> -- content/en/faq.md`.
- It has the same questions, in the same order, as English. A question ends in `?` on its own line, or
  the search data drops it.
- `content/fr/desktop.md`: keep the column headings of the table short, and avoid long words in it. A
  table cannot get narrower than its longest words, and the page would scroll sideways on phones.
