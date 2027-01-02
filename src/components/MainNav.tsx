import { useRef, useState, type KeyboardEvent } from 'react'
import { Link } from '../router'
import { NewTabIcon } from './NewTabIcon'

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

/**
 * The main links. On phones they are behind a menu button; on wider screens the
 * CSS hides the button and always shows the links, whatever `open` is.
 */
export function MainNav() {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Focus would be lost along with the hidden links, so put it on the button.
  const close = () => {
    setOpen(false)
    buttonRef.current?.focus()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (open && e.key === 'Escape') close()
  }

  return (
    // The links are the real controls; this only catches Escape from any of them.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <nav aria-label="Main" className="main-nav" onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className="menu-button"
        aria-label="Menu"
        aria-expanded={open}
        aria-controls="main-nav-list"
        onClick={() => setOpen(!open)}
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="28" height="28">
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 6h16M4 12h16M4 18h16'}
          />
        </svg>
      </button>
      <ul id="main-nav-list" className={open ? 'nav-list open' : 'nav-list'}>
        {NAV.map((item) => (
          <li key={item.label}>
            {'to' in item ? (
              <Link to={item.to} onClick={close}>
                {item.label}
              </Link>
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
  )
}
