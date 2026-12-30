# Brazilian Portuguese: translation decisions

Read this before writing or reviewing Portuguese text. No native speaker has reviewed the text yet.

## Where the wording comes from

1. The [Windows app's Portuguese text](https://github.com/Cognirush-Labs-LLP/icompress-win/blob/main/MIC_Source/miCompressor/lang/Portuguese-Brazil_pt-BR.csv),
   so that both apps use the same words. No person has checked it either, so do not take it as proof
   that a wording is good.
2. [Microsoft's Portuguese (Brazil) style guide](https://learn.microsoft.com/en-us/globalization/reference/microsoft-style-guides).

Use other wording where the same English means something else in this app. The table marks those.

Browsers set to Portugal, Angola or Mozambique open this text too, decided on 2026-12-29. Their readers
understand it, though they use other words. Write for Brazil: arquivo, tela and celular, not ficheiro,
ecrã and telemóvel.

## Numbers

The noun changes with the number: 1 imagem, 2 imagens. The app has one text per message, so put the
number **after** the noun: `Imagens: {count}`, `todas as imagens ({count})`. A number that is always
above 1, such as an animation's frames, can stand before it.

Do not write `imagem(ns)`. Check a new text with 0, 1 and 2.

Write limits in the pages the Brazilian way: 2.000 arquivos, 5,5 GB.

## Spaces and quotation marks

- Units have a **non-breaking** space (U+00A0) before them: `100 MB`, `{cap} megapixels`. With an
  ordinary space the line can break there. The two look the same in most editors.
  `src/i18n/i18n-consistency.spec.ts` checks this in the messages and the pages.
- `%` has no space before it: `94%`. French and German have one.
- Quotation marks are `“` and `”`, as in the Windows app.

## Gender

An image is feminine and a file is masculine: `Comprimida`, `Ignoradas`, `o arquivo ... danificado`. Do
not make a word agree with `{filename}` or `{name}` directly. Write `{filename}: imagem grande demais`.

Do not assume the visitor's gender. Obrigado and bem-vindo are examples of words to avoid.

## Tamanho

_Tamanho_ means both file size and width × height, and the Windows app uses it for both. Here:

- File size: `tamanho do arquivo`. Only the button beside Qualidade is shorter: `Tamanho máx.`, with KB
  and MB right below it.
- Width and height: `dimensões`. To change them: `redimensionar`, or `reduzir` when they only shrink.

## Terms

| English | Portuguese | Source and reason |
| --- | --- | --- |
| Selected images | Seleção | Ours. The count beside it already says Imagens. |
| Compress, Compressed | Comprimir, Comprimida | Windows |
| Quality, Format | Qualidade, Formato | Windows |
| Size (the limit) | Tamanho máx. | Ours. Tamanho do arquivo takes two lines in the button. |
| Dimension | Dimensões | Windows, in its messages. See “Tamanho”. |
| Original size | Dimensões originais | Ours. Tamanho original is a file size in the Windows app. |
| LOW, MED, HIGH | Baixa, Média, Alta | Windows |
| Don't change (format) | Manter igual | Windows |
| Fit within long edge | Lado maior máx. | Windows |
| Fixed width, Fixed height | Largura fixa, Altura fixa | Windows |
| Original kept | Original mantido | Ours |
| Lossless | sem perda | Ours |
| Edit, Edited | Editar, Editada | Windows |
| Edit changes | Continuar editando | Ours |
| Remove edit | Remover edição | Windows |
| Rotate left, Rotate right | Girar para a esquerda, Girar para a direita | Windows |
| Crop, crop area | cortar, corte, área de corte | Windows |
| Free (any shape) | Livre | Windows |
| Fit | Ajustar | Windows |
| Preview | Prévia | Windows |
| Background | Fundo | Windows |
| Failed, Skipped, Processed | Com falha, Ignoradas, Processadas | Windows |
| Succeeded | Com sucesso | Ours. Pairs with Com falha. |
| Pending | Restantes | Windows “Remaining” |
| Clear | Remover todas | Ours. Windows has Limpar lista, but here the list view is a button beside it. |
| Frame | quadro | Ours. On the small label: Só 1º quadro. |
| Options | Opções | Ours |
| Hide (the settings) | Ocultar | Windows “Hide Filters” |
| Additional options | Mais opções | Ours |
| Hide faces | Ocultar rostos | Ours |
| (animated images not supported) | (exceto animações) | Ours. It must fit on one line beside “Hide faces”. |
| Blur face, Draw smiley | Desfocar, Cobrir com emoji | Ours. Emoji is the everyday word. |
| Camera RAW file | arquivo RAW de câmera | Ours |
| Download | Baixar; as a noun, download | The word phones use |
| Share, Upload | Compartilhar, enviar | The words phones use |
| Batch | lote | Windows |
| Supported (a format or file) | compatível | Windows |
| Desktop app | aplicativo para computador | Ours |
| Privacy, Terms | Privacidade, Termos | Windows |
| FAQ, Credits | FAQ, Créditos | Ours. The page's heading is Perguntas frequentes. |

These stay as they are: Mass Image Compressor, iCompress, format names, KB, MB, GB, ZIP, HD, FHD,
2K, 4K, IG, Live Photo, pull request and GNU AGPL v3. Open source is código aberto.

## Style

- Você, left out where the meaning is clear. Fewer possessives than English: as imagens, not always
  suas imagens.
- Aplicativo, not app or programa.
- `Selecione “Baixar”` for press, click and tap.
- Short everyday words and simple tenses. No “vamos estar enviando”.
- `Não foi possível ...` for something that failed, `não consegue` for something the browser or app
  cannot do. Do not blame the user, and no exclamation marks.
- `“ ”` around the name of a button or option in the interface. In the FAQ, bold without quotes, as in
  English.
- `...` for an ellipsis.
- Only the first word of a button or heading has a capital.
- Lower case after a colon.
- No dash in a sentence: use a comma, a colon or a new sentence. Page titles have `–` before or after
  the app's name.

## Where we differ from Microsoft's guide

The guide was read in full in December 2026. These differences are on purpose:

| Microsoft's guide | We use | Reason |
| --- | --- | --- |
| Capitals as in the English label | Only on the first word | The Windows app does, and it is normal Portuguese. |
| email | e-mail | The usual spelling in Brazil. |
| Falha ao ... for “Failed to” | Não foi possível ... | The guide allows both, and it blames less. |

## Pages

- `content/pt-BR/faq.md` was translated from the English FAQ as it was when Portuguese was added. To
  see what has changed since, find the commit that added the file with
  `git log --diff-filter=A --format=%h -- content/pt-BR/faq.md`, then run
  `git diff <commit> -- content/en/faq.md`.
- It has the same questions, in the same order, as English. A question ends in `?` on its own line, or
  the search data drops it.
- `content/pt-BR/desktop.md`: keep the column headings of the table short, and avoid long words in it.
  A table cannot get narrower than its longest words, and the page would scroll sideways on phones.
