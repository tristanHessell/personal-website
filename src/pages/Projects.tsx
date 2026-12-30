import { Link } from '../router'

type Project = { name: string; description: string } & (
  | { to: string } // page on this site
  | { href: string } // external site
)

const PROJECTS: Project[] = [
  {
    to: '/projects/13',
    name: '13',
    description:
      'Record yourself with your microphone and hear it reshaped to sound as close as possible to Anthony Hudson saying "13".',
  },
  {
    href: 'https://www.hessellmakes.com.au',
    name: 'Hessellmakes',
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
                <a href={p.href}>{p.name}</a>
              )}
            </h2>
            <p>{p.description}</p>
          </li>
        ))}
      </ul>
    </article>
  )
}
