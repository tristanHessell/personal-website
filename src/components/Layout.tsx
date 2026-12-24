import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useRouter } from '../router'
import { ThemeToggle } from './ThemeToggle'

const YEAR = new Date().getFullYear()

const NAV = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/art', label: 'Art' },
  { to: '/projects', label: 'Projects' },
  { to: '/puzzles', label: 'Puzzles' },
]

export function Layout({ title, children }: { title: string; children: ReactNode }) {
  const { path } = useRouter()
  const mainRef = useRef<HTMLElement>(null)
  const firstRender = useRef(true)

  // On client-side navigation: update the document title and move focus to
  // the new page's main content so screen reader and keyboard users know the
  // page changed (browsers do this for full page loads, not for SPAs).
  useEffect(() => {
    document.title = title === 'Home' ? 'Tristan Hessell' : `${title} – Tristan Hessell`
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    mainRef.current?.focus()
  }, [path, title])

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="site-name">
            Tristan Hessell
          </Link>
          <nav aria-label="Main">
            <ul className="nav-list">
              {NAV.map((item) => (
                <li key={item.to}>
                  <Link to={item.to}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <ThemeToggle />
        </div>
      </header>
      <main id="main" ref={mainRef} tabIndex={-1} className="container">
        {children}
      </main>
      <footer className="site-footer">
        <div className="container">
          <p>© {YEAR} Tristan Hessell</p>
        </div>
      </footer>
    </>
  )
}
