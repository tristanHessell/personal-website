import { useEffect, useRef, type ReactNode } from 'react'
import { updateHead } from '../head'
import { Link, useRouter } from '../router'
import { Face } from './Face'
import { NewTabIcon } from './NewTabIcon'
import { ThemeToggle } from './ThemeToggle'

const YEAR = new Date().getFullYear()

type NavItem = { label: string } & (
  | { to: string } // page on this site
  | { href: string } // separate site, opened in a new tab
)

const NAV: NavItem[] = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { href: 'https://tristanhessell.github.io/resume/', label: 'Resume' },
  { to: '/thoughts', label: 'Thoughts' },
  { to: '/art', label: 'Art' },
  { to: '/projects', label: 'Projects' },
  { to: '/puzzles', label: 'Puzzles' },
]

export function Layout({ children }: { children: ReactNode }) {
  const { path } = useRouter()
  const mainRef = useRef<HTMLElement>(null)
  const firstRender = useRef(true)

  // On client-side navigation: update the title and other head tags, and move focus to
  // the new page's main content so screen reader and keyboard users know the
  // page changed (browsers do this for full page loads, not for SPAs).
  useEffect(() => {
    updateHead(path)
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    mainRef.current?.focus()
  }, [path])

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="site-name">
            <Face className="site-icon" />
            Tristan Hessell
          </Link>
          <nav aria-label="Main">
            <ul className="nav-list">
              {NAV.map((item) => (
                <li key={item.label}>
                  {'to' in item ? (
                    <Link to={item.to}>{item.label}</Link>
                  ) : (
                    <a href={item.href} target="_blank" rel="noopener">
                      {item.label}
                      <NewTabIcon />
                    </a>
                  )}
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
