import { NewTabIcon } from '../components/NewTabIcon'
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
