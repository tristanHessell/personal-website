import { Link } from '../router'

export function NotFound() {
  return (
    <section className="prose" aria-labelledby="nf-title">
      <h1 id="nf-title">Page not found</h1>
      <p>Sorry, there is no page at this address.</p>
      <p>
        <Link to="/">Go to the home page</Link>
      </p>
    </section>
  )
}
