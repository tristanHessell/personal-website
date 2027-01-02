import { ThoughtMeta } from '../components/ThoughtMeta'
import { Link } from '../router'
import { thoughtPath, THOUGHTS } from '../thoughts'

const NEWEST_FIRST = THOUGHTS.toSorted((a, b) => b.date.localeCompare(a.date))

export function Thoughts() {
  return (
    <article className="prose" aria-labelledby="thoughts-title">
      <h1 id="thoughts-title">Thoughts</h1>
      <p className="lede">
        What I think about programming, agent-driven development, managing teams
        and whatever else comes up at work.
      </p>
      {NEWEST_FIRST.length === 0 ? (
        <p>Nothing here yet. The first one is on its way.</p>
      ) : (
        <ul className="project-list">
          {NEWEST_FIRST.map((t) => (
            <li key={t.slug}>
              <h2>
                <Link to={thoughtPath(t)}>{t.title}</Link>
              </h2>
              <ThoughtMeta thought={t} />
              <p>{t.description}</p>
            </li>
          ))}
        </ul>
      )}
    </article>
  )
}
