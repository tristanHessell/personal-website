import { Marked, type Token } from 'marked'
import type { Plugin } from 'vite'
import type { Thought } from '../src/thoughts.ts'

const marked = new Marked({
  renderer: {
    // Wide code scrolls sideways, so the keyboard has to be able to reach it.
    code({ text, escaped }) {
      const code = escaped ? text : text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
      return `<pre tabindex="0"><code>${code}\n</code></pre>\n`
    },
  },
})

/** "2027-01-31: Title", or the same inside ~~ ~~ once it is outdated. */
const HEADING = /^(~~)?(\d{4}-\d{2}-\d{2}): (.+)\1$/

function isDay(value: string) {
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value)
}

/** Splits an area's Markdown into its thoughts, in the order they are written. */
export function parseThoughts(source: string): Thought[] {
  const thoughts: { heading: string; body: Token[] }[] = []
  for (const token of marked.lexer(source)) {
    if (token.type === 'heading' && token.depth <= 2) {
      thoughts.push({ heading: token.text, body: [] })
    } else if (thoughts.length) {
      thoughts.at(-1)!.body.push(token)
    } else if (token.type !== 'space') {
      throw new Error(`Text before the first thought: "${token.raw.trim()}"`)
    }
  }
  return thoughts.map(({ heading, body }) => {
    const [, strike, date, title] = heading.match(HEADING) ?? []
    if (!date || !isDay(date) || title.startsWith('~~') || title.endsWith('~~')) {
      throw new Error(`Expected "## YYYY-MM-DD: Title" or "## ~~YYYY-MM-DD: Title~~", not "## ${heading}"`)
    }
    const html = marked.parser(body).trim()
    if (!html) throw new Error(`"${heading}" has no description`)
    return {
      date,
      titleHtml: marked.parseInline(title, { async: false }),
      outdated: strike !== undefined,
      html,
    }
  })
}

/** Makes an area's .md import its thoughts, so browsers don't have to download a Markdown parser. */
export function thoughts(): Plugin {
  return {
    name: 'thoughts',
    transform(source, id) {
      if (!id.endsWith('.md')) return
      return {
        code: `export default ${JSON.stringify(parseThoughts(source))}`,
        map: null,
        moduleType: 'js',
      }
    },
  }
}
