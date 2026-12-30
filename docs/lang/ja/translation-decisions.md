# Japanese: translation decisions

Read this before writing or reviewing Japanese text. No native speaker has reviewed the text yet.

## Where the wording comes from

1. The [Windows app's Japanese text](https://github.com/Cognirush-Labs-LLP/icompress-win/blob/main/MIC_Source/miCompressor/lang/Japanese_ja.csv), so that
   both apps use the same words.
2. [Microsoft's Japanese style guide](https://learn.microsoft.com/en-us/globalization/reference/microsoft-style-guides).

Use other wording where the same English means something else in this app. The table marks those.

## Terms

| English | Japanese | Source and reason |
| --- | --- | --- |
| Quality | 画質 | Windows |
| Format | 形式 | Windows |
| Size (the limit) | ファイル サイズ | Windows |
| Dimension | 画像サイズ | Ours. サイズ alone could be read as file size. |
| Original size | 元のサイズのまま | Windows "Keep Same". Its "Original Size" (圧縮前のサイズ) means file size. |
| Fit within long edge | 長辺の上限 | Windows "Max Longest Edge" |
| Fixed width, Fixed height | 幅を指定, 高さを指定 | Windows |
| Don't change (format) | 元の形式のまま | Windows |
| Original, Compressed | 元の画像, 圧縮後 | Windows |
| Original kept | 元のファイルを使用 | Windows "Used original file" |
| Crop, crop area | トリミング, トリミング枠 | Windows |
| Rotate left, Rotate right | 左に回転, 右に回転 | Windows |
| Edit, Edited, Remove edit | 編集, 編集済み, 編集を取り消す | Windows |
| Fit | 全体表示 | Windows |
| Failed, Skipped, Processed | 失敗, スキップ, 処理済み | Windows |
| Clear | すべてクリア | Windows "Remove All" |
| Animated image | アニメーション画像 | Windows |
| Not supported | 対応していない | Windows |
| Terms, Privacy | 利用規約, プライバシー | Windows |
| Language | 言語 | Windows |
| Options | 設定 | Ours. オプション cuts off the app name on phones. |
| Hide (the settings) | 閉じる | Ours. The button closes the settings; 非表示 suits something that stays on the page. |
| Drop images to compress | ここに画像をドロップ | Ours. A longer text breaks inside ドロップ on phones. |
| Leave, Stay | 離れる, とどまる | Ours. Browsers use 離れる for leaving a page. |
| Batch | 一度に処理できる…, 今回の画像, 一括 | Ours. Japanese has no everyday word for it, so say what is meant. |
| Hide faces, Draw smiley | 顔を隠す, スマイリーで隠す | Ours |
| Camera RAW file | カメラの RAW ファイル | Ours |
| Desktop application | デスクトップ版 | Ours |
| Lossless | 可逆圧縮 | The usual technical word |

These stay as they are: Mass Image Compressor, iCompress, format names, ZIP, HD, FHD, 2K, 4K, IG, KB,
MB and GNU AGPL v3.

## Style

- Sentences end in です or ます. Buttons, labels and headings are nouns or plain verbs, without 。
- Half-width `?`, `!`, `:`, `( )` and digits. 、 and 。 are full-width.
- A space between Japanese and Latin letters, digits or placeholders: `画像 {count} 枚`.
- A space inside katakana compounds: ファイル サイズ, ソース コード.
- Long vowels are written out: フォルダー, ブラウザー.
- `...` for an ellipsis, as in the Windows app.
- Count images with 枚 and files with 個.
- Put the name of a button or option in square brackets: [ダウンロード]. In the FAQ do not follow it
  with `(`, which would make it a link.
- Do not write あなた. Leave the user out, or write お使いの.
- Write もう一度, not 再度; or 使えます, not 使用が可能です.
- Say what the user can do next with …してください.

## Pages

- `content/ja/faq.md` was translated from `content/en/faq.md` at commit `512777c`. To see what has
  changed since: `git diff 512777c -- content/en/faq.md`. Two later changes are already in it: the
  question about changing the language, and the languages named in the answer about translating.
- It has the same questions, in the same order, as English. A question ends in `?` on its own line,
  or the search data drops it.
- `content/ja/desktop.md` uses ○ and × for Yes and No, as Japanese comparison tables do.
