import { Link } from '../router'

type Project = { name: string; description: string } & (
  | { to: string } // page on this site
  | { href: string } // separate site, opened in a new tab
)

const PROJECTS: Project[] = [
  {
    to: '/projects/13',
    name: '13',
    description:
      'Record yourself with your microphone and hear it reshaped to sound as close as possible to Anthony Hudson saying "13".',
  },
  {
    href: 'https://tristanhessell.github.io/star-trek-aliens/',
    name: 'Star Trek Aliens',
    description:
      'Interactive charts of which alien species appear in which Star Trek series, seasons and episodes, and which appear together.',
  },
  {
    href: 'https://www.hessellmakes.com.au',
    name: 'HessellMakes',
    description:
      'Custom, hand-stitched kangaroo leather soccer balls. The "Hessell" here is my sister, not me.',
  },
]

/** Box with an arrow leaving it, plus the same message for screen readers. */
function NewTabIcon() {
  return (
    <>
      <svg className="new-tab-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9"
        />
      </svg>
      <span className="visually-hidden"> (opens in a new tab)</span>
    </>
  )
}

export function Projects() {
  return (
    <article className="prose" aria-labelledby="projects-title">
      <h1 id="projects-title">Projects</h1>
      <p className="lede">Small things I've built for fun, and one I haven't.</p>
      <ul className="project-list">
        {PROJECTS.map((p) => (
          <li key={p.name}>
            <h2>
              {'to' in p ? (
                <Link to={p.to}>{p.name}</Link>
              ) : (
                <a href={p.href} target="_blank" rel="noopener">
                  {p.name}
                  <NewTabIcon />
                </a>
              )}
            </h2>
            <p>{p.description}</p>
          </li>
        ))}
      </ul>

      <h2>Have a project in mind?</h2>
      <p>
        If you have a project or an idea you'd like me to work on,{' '}
        <Link to="/about">send me a message</Link>.
      </p>
    </article>
  )
}
