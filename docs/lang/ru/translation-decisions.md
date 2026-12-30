# Russian: translation decisions

Read this before writing or reviewing Russian text. No native speaker has reviewed the text yet.

## Where the wording comes from

1. The [Windows app's Russian text](https://github.com/Cognirush-Labs-LLP/icompress-win/blob/main/MIC_Source/miCompressor/lang/Russian_ru.csv),
   so that both apps use the same words. No person has checked it either, so do not take it as proof
   that a wording is good.
2. [Microsoft's Russian style guide](https://learn.microsoft.com/en-us/globalization/reference/microsoft-style-guides).

Use other wording where the same English means something else in this app. The table marks those.

## Numbers

A Russian noun changes with the number: 1 изображение, 2 изображения, 5 изображений. The app has one
text per message, so put the number **after** the noun, which is then right for every number:

- `Изображений: {count}`, not `{count} изображений`.
- `все изображения ({count})` inside a sentence.
- `до 500`, `не более {cap}` and short units such as `Мп` and `млн` are safe too.

Microsoft's guide recommends this and forbids `файл(-а, -ов)`. Check a new text with 1, 2, 5 and 21.

Words put in a `{placeholder}` do not change their ending. Give them a place where the basic form is
right: `фон: {color}`, `Оригинал: {filename}`, `в формате {format}`.

## Terms

| English | Russian | Source and reason |
| --- | --- | --- |
| Image | изображение | Windows |
| Quality, Format | Качество, Формат | Windows |
| Size (the limit) | Размер файла | Windows. Never размер alone: it can also mean width and height. |
| Dimension | Размеры | Windows, in its messages. The plural is width and height. |
| Original size | Исходные размеры | Ours, to match Размеры |
| Don't change (format) | Без изменений | Windows |
| Fit within long edge | Макс. длинная сторона | Windows |
| Fixed width, Fixed height | Заданная ширина, Заданная высота | Windows |
| LOW, MED, HIGH | Низко, Средне, Высоко | Windows. Низкое, Среднее, Высокое do not fit on phones. |
| Original, Compressed | Оригинал, Сжатое | Windows, on the two sides of the switch. In sentences: исходный файл. |
| Original kept | Использован исходный файл | Windows |
| Edit, Edited | Изменить, Изменено | Windows |
| Remove edit | Вернуть оригинал | Ours. Windows has Отменить изменения, but here the button is next to Отмена, which only drops the latest changes. |
| Edit changes | Изменить ещё раз | Ours |
| Rotate left, Rotate right | Повернуть влево, Повернуть вправо | Windows |
| Crop, crop area | обрезать, обрезка, рамка обрезки | Windows |
| Free (any shape) | Любое | Windows has Любая. Ours goes with соотношение. |
| Fit | Вписать | Windows |
| Failed, Skipped, Processed | Не удалось, Пропущено, Обработано | Windows |
| Clear | Очистить список | Windows |
| Remove (from the list) | Убрать из списка | Ours. Удалить would sound as if the file is deleted. |
| Animated image | анимация | Ours. Short, and it fits beside “Hide faces”. |
| Options | Опции | Ours. Параметры cuts off the app name on phones. |
| Hide (the settings) | Скрыть | Windows "Hide Filters" |
| Additional options | Дополнительные параметры | Ours |
| Hide faces, Draw smiley | Скрыть лица, Закрыть смайликом | Ours |
| Camera RAW file | файл RAW | Ours. RAW stays in Latin letters. |
| Download, Share | Скачать, Поделиться | Microsoft, and the word phones use |
| Shared | Вы поделились | Ours. Not Отправлено: the app cannot see whether anything was sent. |
| Upload | отправлять | Ours. Загружать can mean both upload and download. |
| Clear temporary data and start again | Очистить и начать заново | Ours. The full text takes three lines on phones. |
| Desktop app | приложение для компьютера | Ours |
| Privacy, Terms | Конфиденциальность, Условия | Windows |
| FAQ, Credits | Вопросы и ответы, Благодарности | Ours |

These stay as they are: Mass Image Compressor, iCompress, format names, KB, MB, GB, ZIP, HD, FHD,
2K, 4K, IG, Live Photo and GNU AGPL v3.

## Style

- вы, in lower case. Write ваш only where it matters whose it is.
- ё wherever it belongs: ещё, чёрный, учётная.
- `«»` around the name of a button or option in the interface. In the FAQ, bold without quotes, as in
  English.
- `...` for an ellipsis, and a noun for work in progress: Поиск лиц...
- Нажмите for press, click and tap.
- Не удалось... for something that failed, не удаётся... for something that cannot be done. Do not
  blame the user (вы не...), and no exclamation marks.
- No verb or adjective that shows whether the user is a man or a woman.
- Verbs rather than nouns made from them: чтобы сжать, not для выполнения сжатия.
- A dash (—) only where Russian grammar needs it, with a space on each side. In a sentence, the space
  before it is non-breaking (U+00A0). So is the space between a number and its unit: `100 MB`,
  `{cap} Мп`.
- After a colon, a small letter.
- Percent without a space, as in the Windows app: 94%.

## Where we differ from Microsoft's guide

The guide was read in full in December 2026. These differences are on purpose:

| Microsoft's guide | We use | Reason |
| --- | --- | --- |
| Straight quotes `""` on web pages | `«»` | The Windows app does, and it is the usual Russian mark. |
| `…` as one character | `...` | The Windows app does. |
| Выберите rather than нажмите, because it suits every way of input | нажмите | Выбрать already means choosing images here. The guide itself mostly writes нажмите. |
| No ё in its examples | ё | The Windows app does, and it helps reading. |
| КБ, МБ, ГБ | KB, MB, GB | The Windows app does, in every language (`docs/culture-specific/README.md`). |

## Pages

- `content/ru/faq.md` was translated from the English FAQ as it was when Russian was added. To see what
  has changed since, find the commit that added the file with
  `git log --diff-filter=A --format=%h -- content/ru/faq.md`, then run
  `git diff <commit> -- content/en/faq.md`.
- It has the same questions, in the same order, as English. A question ends in `?` on its own line, or
  the search data drops it.
- `content/ru/desktop.md`: keep the column headings of the table short, and avoid long words in it. A
  table cannot get narrower than its longest words, and the page would scroll sideways on phones.
