import { Link } from '../router'

export function Home() {
  return (
    <>
      <section className="hero" aria-labelledby="home-title">
        <p className="eyebrow">Hello, I'm</p>
        <h1 id="home-title">Tristan Hessell</h1>
        <p className="lede">
          Software developer. I build things for the web and care about making
          them fast, robust and usable by everyone.
        </p>
        <p className="actions">
          <Link to="/about" className="button">
            More about me
          </Link>
          <Link to="/art" className="button button-secondary">
            See today's art
          </Link>
          <a className="button button-secondary" href="https://github.com/tristanhessell">
            GitHub profile
          </a>
        </p>
      </section>

      <section aria-labelledby="focus-title">
        <h2 id="focus-title">What I focus on</h2>
        <ul className="card-grid">
          <li className="card">
            <h3>Accessibility</h3>
            <p>Interfaces that work with keyboards, screen readers and every way people browse.</p>
          </li>
          <li className="card">
            <h3>Front-end engineering</h3>
            <p>Maintainable TypeScript and React, with a focus on performance and good defaults.</p>
          </li>
          <li className="card">
            <h3>Thoughtful design</h3>
            <p>Clear, readable layouts that adapt to any screen size and colour preference.</p>
          </li>
        </ul>
      </section>
    </>
  )
}
