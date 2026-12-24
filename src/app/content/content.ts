import { defaultLocale, operator } from '@/config/site'

export type ContentPageId = 'faq' | 'privacy' | 'terms' | 'desktop'

// Eagerly bundled as raw text at build time — identical behaviour in `pnpm dev`, the client
// build and vite-ssg's Node prerender pass, since nothing here is a runtime fetch (Technical
// Design §12.4). Glob is rooted at the project root, matching `content/<locale>/<page>.md`.
const rawFiles = import.meta.glob('/content/*/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>

function keyFor(locale: string, page: ContentPageId): string {
  return `/content/${locale}/${page}.md`
}

const commitToken = /\{\{sourceCommit(?:Url)?\}\}/

/**
 * Replaces each `{{name}}` with the matching value of `operator` (src/config/site.ts), or with the
 * commit the build was made from: `{{sourceCommit}}` (short form) and `{{sourceCommitUrl}}` (that
 * commit in the source repository). When the commit is unknown, every line holding one of those two
 * tokens is dropped, so content keeps such a sentence on a line of its own. An unknown name throws
 * rather than rendering literally, so a typo cannot ship as visible `{{...}}` text inside a legal
 * page or a FAQ answer.
 */
export function substituteOperatorTokens(raw: string, commit: string = __SOURCE_COMMIT__): string {
  const text = commit
    ? raw
    : raw
        .split('\n')
        .filter((line) => !commitToken.test(line))
        .join('\n')
  const values: Record<string, string> = {
    ...operator,
    sourceCommit: commit.slice(0, 7),
    sourceCommitUrl: `${operator.sourceUrl}/tree/${commit}`,
  }
  return text.replace(/\{\{(\w+)\}\}/g, (_token, name: string) => {
    if (!Object.hasOwn(values, name)) {
      throw new Error(`content: unknown token "{{${name}}}"`)
    }
    return values[name]!
  })
}

/**
 * Returns the raw markdown for `page` in `locale`, falling back to the default locale's file
 * when `locale` has none (R-S5). Throws only if the default locale is also missing the file,
 * which is an authoring bug (every page must exist at least in the default locale).
 */
export function loadRawContent(locale: string, page: ContentPageId): string {
  const raw = rawFiles[keyFor(contentLocale(locale, page), page)]
  if (raw === undefined) {
    throw new Error(`content: no "${page}" page found for locale "${locale}" or fallback "${defaultLocale}"`)
  }
  return substituteOperatorTokens(raw)
}

/** The locale `page` is actually written in when shown in `locale` (R-S5's fallback). */
export function contentLocale(locale: string, page: ContentPageId): string {
  return keyFor(locale, page) in rawFiles ? locale : defaultLocale
}
