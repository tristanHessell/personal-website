import { Portrait } from '../components/Portrait'
import { SocialLinks } from '../components/SocialLinks'
import { Link } from '../router'

export function Home() {
  return (
    <>
      <section className="hero intro" aria-labelledby="home-title">
        <div className="intro-text">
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
          </p>
          <SocialLinks />
        </div>
        <Portrait />
      </section>

    </>
  )
}
