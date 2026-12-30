# Simplified Chinese: translation decisions

Read this before writing or reviewing Simplified Chinese text. No native speaker has reviewed the text
yet.

The code is `zh-Hans`, as in the Windows app. It names the script, not a country, because readers in
Singapore use it too.

## Where the wording comes from

1. The [Windows app's Chinese text](https://github.com/Cognirush-Labs-LLP/icompress-win/blob/main/MIC_Source/miCompressor/lang/Chinese-Simplified_zh-Hans.csv),
   so that both apps use the same words. A person has checked most of its general terms; its texts
   about cropping and editing are marked as not checked.
2. [Microsoft's Simplified Chinese style guide](https://learn.microsoft.com/en-us/globalization/reference/microsoft-style-guides).

Use other wording where the same English means something else in this app. The table marks those.

## Terms

| English | Chinese | Source and reason |
| --- | --- | --- |
| Image, photo | 图片, 照片 | Windows |
| Quality | 质量 | Windows |
| Format | 格式 | Windows |
| Size (the limit) | 文件大小 | Windows |
| Dimension | 尺寸 | Windows. 尺寸 is width and height, 大小 is file size. Do not mix them. |
| Original size | 保持原尺寸 | Windows "Keep Same". Its "Original Size" (原始大小) means file size. |
| Fit within long edge | 限制最长边 | Windows "Max Longest Edge" |
| Fixed width, Fixed height | 固定宽度, 固定高度 | Windows |
| Don't change (format) | 保持原格式 | Windows |
| Original, Compressed | 原图, 压缩后 | Windows |
| Original kept | 已使用原文件 | Windows "Used original file" |
| Crop, crop area | 裁剪, 裁剪框 | Windows |
| Rotate left, Rotate right | 向左旋转, 向右旋转 | Windows |
| Edit, Edited, Remove edit | 编辑, 已编辑, 移除编辑 | Windows |
| Edit changes | 继续编辑 | Ours. The button opens the earlier edits again. |
| Fit | 适配 | Windows |
| Failed, Skipped, Processed | 失败, 跳过, 已处理 | Windows |
| Clear | 清空全部 | Windows "Remove All" |
| Terms, Privacy | 条款, 隐私 | Windows |
| Language | 语言 | Windows |
| Animated image | 动图 | Ours. The everyday word, and short enough for the label on an image. |
| Animated WebP, PNG, AVIF | 动画 WebP, 动画 PNG, 动画 AVIF | Windows |
| Options | 设置 | Ours. Short, so that the app name fits beside it on phones. |
| Hide (the settings) | 收起 | Ours. The button closes the settings; 隐藏 is used for hiding faces. |
| Additional options | 其他选项 | Ours |
| Drop images to compress | 拖放图片到此处 | Windows "Drag & Drop Images or Folders", shortened |
| Hide faces, Draw smiley | 隐藏人脸, 用笑脸遮挡 | Ours |
| Camera RAW file | 相机 RAW 文件 | Ours |
| Share | 分享 | Ours. Android and most apps use it; iPhones say 共享. |
| Leave, Stay | 离开, 留在此页 | Ours |
| Batch | 一次, 批量, 这些图片 | Ours. Say what is meant rather than use one word. |
| Desktop application | 桌面版 | Ours |
| License, Credits | 许可证, 致谢 | Ours |
| Lossless | 无损 | The usual technical word |

These stay as they are: Mass Image Compressor, iCompress, format names, ZIP, HD, FHD, 2K, 4K, IG, KB,
MB and GNU AGPL v3.

## Style

- 你, not 您. Leave it out where the sentence works without it.
- Full-width `，` `。` `？` `：` `；` and `（ ）`, also in the interface. Parentheses around only Latin
  letters or digits are half-width with a space before: `Photoshop (PSD) 文件`. Around a placeholder
  they are full-width, as in the Windows app: `压缩（{count}）`.
- A space between Chinese and Latin letters, digits or placeholders, but not next to full-width
  punctuation: `已处理 {processed}/{total} 张`.
- Put the name of a button or option in “ ”, without bold: “下载”. Markdown does not end bold text
  after `”` when a Chinese character follows, so the `**` would show on the page.
- `...` for an ellipsis, as in the Windows app, and 正在... for work in progress: 正在生成预览...
- No dash (—). Use a comma, a full stop or a colon.
- Count images and faces with 张, and files with 个.
- 点击 for press, click and tap.
- 到, not 至, for "to": 发送电子邮件到.
- Leave out 你的 where it is clear whose it is.
- 上限 for a maximum. Ask the user to do something with 请.
- Avoid 最好, 最强 and 唯一 when describing the app.

## Where we differ from Microsoft's guide

All the text was checked against the guide in December 2026. These differences are on purpose:

| Microsoft's guide | We use | Reason |
| --- | --- | --- |
| Half-width `?` `:` `( )` in the interface | Full-width | The Windows app does, also in text that a person has checked. |
| 选择 rather than 点击, because it suits every way of input | 点击 | 选择 already means choosing images here. The Windows app uses 点击 too, but no person has checked those texts. |
| 计算机 for "computer", 电脑 for "PC" | 电脑 | The everyday word. |

## Pages

- `content/zh-Hans/faq.md` was translated from the English FAQ as it was when Chinese was added. To
  see what has changed since, find the commit that added the file with
  `git log --diff-filter=A --format=%h -- content/zh-Hans/faq.md`, then run
  `git diff <commit> -- content/en/faq.md`.
- It has the same questions, in the same order, as English. A question ends in `？` on its own line,
  or the search data drops it.
