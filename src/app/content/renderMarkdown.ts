import MarkdownIt from 'markdown-it'

// `html: false`: content files are authored prose, not a place for arbitrary HTML — keeping
// the parser's HTML passthrough off means `renderMarkdown`'s output is safe to use with
// `v-html` without a separate sanitisation step.
const md = new MarkdownIt({ html: false })

interface RenderEnv {
  localizePath: (path: string) => string
}

md.renderer.rules.link_open = (tokens, index, options, env, self) => {
  const token = tokens[index]!
  const href = token.attrGet('href')
  if (typeof href === 'string' && href.startsWith('/')) {
    token.attrSet('href', (env as unknown as RenderEnv).localizePath(href))
  }
  return self.renderToken(tokens, index, options)
}

/**
 * Renders authored markdown to HTML. Content files link to other pages of the site by their
 * unprefixed path (`/privacy`) in every language; `localizePath` turns that into the address for
 * the language being shown.
 */
export function renderMarkdown(
  raw: string,
  localizePath: RenderEnv['localizePath'] = (path) => path,
): string {
  return md.render(raw, { localizePath } satisfies RenderEnv)
}
