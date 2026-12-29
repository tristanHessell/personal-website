import { Link } from '../router'

const PUZZLES = [
  {
    to: '/puzzles/magnet-tiles',
    name: 'Magnet tiles',
    description:
      'Slide magnetic tiles until each colour is in one piece, without letting the group come apart. A new board every day.',
  },
  {
    to: '/puzzles/tilt',
    name: 'Tilt',
    description:
      'Tilt the board to slide every marble at once, and merge them until one of each colour is left. A new board every day.',
  },
]

export function Puzzles() {
  return (
    <article className="prose" aria-labelledby="puzzles-title">
      <h1 id="puzzles-title">Puzzles</h1>
      <p className="lede">Small puzzles to play in your browser.</p>
      <ul className="project-list">
        {PUZZLES.map((p) => (
          <li key={p.to}>
            <h2>
              <Link to={p.to}>{p.name}</Link>
            </h2>
            <p>{p.description}</p>
          </li>
        ))}
      </ul>
    </article>
  )
}
