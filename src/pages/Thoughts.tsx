import { Link } from '../router'
import { areaPath, AREAS } from '../thoughts'

export function Thoughts() {
  return (
    <article className="prose" aria-labelledby="thoughts-title">
      <h1 id="thoughts-title">Thoughts</h1>
      <p className="lede">
        What I think at the moment, and what I used to think. When I change my
        mind, the old thought stays, struck through, with the reason.
      </p>
      <ul className="project-list">
        {AREAS.map((a) => (
          <li key={a.slug}>
            <h2>
              <Link to={areaPath(a)}>{a.title}</Link>
            </h2>
            <p>{a.description}</p>
          </li>
        ))}
      </ul>
    </article>
  )
}
