import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react'

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

/** Current path relative to the site base, always starting with "/". */
function currentPath(): string {
  const path = window.location.pathname
  const rel = path.startsWith(BASE) ? path.slice(BASE.length) : path
  return rel.replace(/\/+$/, '') || '/'
}

type RouterValue = { path: string; navigate: (to: string) => void }
const RouterContext = createContext<RouterValue | null>(null)

type RouterProps = { initialPath?: string; children: ReactNode }

export function Router({ initialPath, children }: RouterProps) {
  const [path, setPath] = useState(() => initialPath ?? currentPath())

  useEffect(() => {
    const onPop = () => setPath(currentPath())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const navigate = useCallback((to: string) => {
    if (to === currentPath()) return
    window.history.pushState(null, '', BASE + to)
    window.scrollTo(0, 0)
    setPath(to)
  }, [])

  return (
    <RouterContext.Provider value={{ path, navigate }}>
      {children}
    </RouterContext.Provider>
  )
}

// oxlint-disable-next-line react/only-export-components
export function useRouter(): RouterValue {
  const ctx = useContext(RouterContext)
  if (!ctx) throw new Error('useRouter must be used inside <Router>')
  return ctx
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  to: string
}

/** Internal link: a real <a href> (works without JS / in new tabs) that navigates client-side. */
export function Link({ to, onClick, children, ...rest }: LinkProps) {
  const { path, navigate } = useRouter()
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    )
      return
    e.preventDefault()
    navigate(to)
  }
  return (
    <a
      href={BASE + to}
      onClick={handle}
      aria-current={path === to ? 'page' : undefined}
      {...rest}
    >
      {children}
    </a>
  )
}
