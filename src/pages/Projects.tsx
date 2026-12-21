import { Link } from '../router'

const PROJECTS = [
  {
    to: '/projects/13',
    name: '13',
    description:
      'Record yourself with your microphone and hear it reshaped to sound as close as possible to Anthony Hudson saying "13".',
  },
  {
    to: '/art',
    name: 'Generative art',
    description: 'A new piece of art and a soundtrack, generated for every day.',
  },
]

export function Projects() {
  return (
    <article className="prose" aria-labelledby="projects-title">
      <h1 id="projects-title">Projects</h1>
      <p className="lede">Small things I've built for fun.</p>
      <ul className="project-list">
        {PROJECTS.map((p) => (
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
