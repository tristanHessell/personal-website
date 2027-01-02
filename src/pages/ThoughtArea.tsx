import { parseDay } from '../date'
import { Link } from '../router'
import type { Area, Thought } from '../thoughts'

const THOUGHTS = import.meta.glob<Thought[]>('../thoughts/*.md', { eager: true, import: 'default' })

const FORMAT = new Intl.DateTimeFormat('en-AU', { dateStyle: 'long' })

/* The HTML here is safe to insert: it comes only from files in this repo. */
function ThoughtItem({ thought: { date, titleHtml, outdated, html } }: { thought: Thought }) {
  const title = { __html: titleHtml }
  return (
    <li>
      <h2>
        {outdated ? <s dangerouslySetInnerHTML={title} /> : <span dangerouslySetInnerHTML={title} />}
      </h2>
      <p className="thought-meta">
        <time dateTime={date}>{FORMAT.format(parseDay(date))}</time>
        {/* In words too, because screen readers don't mention strikethrough. */}
        {outdated && ' · I no longer think this'}
      </p>
      <details>
        <summary>
          {outdated ? 'Why I changed my mind' : 'Why I think this'}
          <span className="visually-hidden">
            : <span dangerouslySetInnerHTML={title} />
          </span>
        </summary>
        <div dangerouslySetInnerHTML={{ __html: html }} />
      </details>
    </li>
  )
}

export function ThoughtArea({ area }: { area: Area }) {
  const thoughts = THOUGHTS[`../thoughts/${area.slug}.md`]
  // Every page is rendered during the build, so this stops one being published without its thoughts.
  if (!thoughts) throw new Error(`src/thoughts/${area.slug}.md is missing`)
  return (
    <article className="prose" aria-labelledby="area-title">
      <h1 id="area-title">{area.title}</h1>
      {thoughts.length === 0 ? (
        <p>Nothing here yet.</p>
      ) : (
        <ul className="project-list">
          {thoughts.map((t) => (
            <ThoughtItem key={t.date + t.titleHtml} thought={t} />
          ))}
        </ul>
      )}
      <p>
        <Link to="/thoughts">All areas</Link>
      </p>
    </article>
  )
}
