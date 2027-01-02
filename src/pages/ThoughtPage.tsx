import { ThoughtMeta } from '../components/ThoughtMeta'
import { Link } from '../router'
import type { Thought } from '../thoughts'

const HTML = import.meta.glob<string>('../thoughts/*.md', { eager: true, import: 'default' })

export function ThoughtPage({ thought }: { thought: Thought }) {
  const html = HTML[`../thoughts/${thought.slug}.md`]
  // Every page is rendered during the build, so this stops one being published empty.
  if (html === undefined) throw new Error(`src/thoughts/${thought.slug}.md is missing`)
  return (
    <article className="prose" aria-labelledby="thought-title">
      <h1 id="thought-title">{thought.title}</h1>
      <ThoughtMeta thought={thought} />
      {/* Safe: the HTML comes only from files in this repo. */}
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <p>
        <Link to="/thoughts">All thoughts</Link>
      </p>
    </article>
  )
}
