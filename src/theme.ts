import { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

export type Theme = 'light' | 'dark'
const query = '(prefers-color-scheme: dark)'

function systemTheme(): Theme {
  if (import.meta.env.SSR) return 'light'
  return window.matchMedia(query).matches ? 'dark' : 'light'
}

function savedTheme(): Theme | null {
  try {
    const t = localStorage.getItem('theme')
    return t === 'light' || t === 'dark' ? t : null
  } catch {
    return null
  }
}

/** Follows the OS preference until the user picks a theme explicitly. */
export function useTheme() {
  const [saved, setSaved] = useState<Theme | null>(savedTheme)
  const [system, setSystem] = useState<Theme>(systemTheme)

  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = () => setSystem(mq.matches ? 'dark' : 'light')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const theme = saved ?? system

  useEffect(() => {
    if (saved) document.documentElement.dataset.theme = saved
    else delete document.documentElement.dataset.theme
  }, [saved])

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    try {
      localStorage.setItem('theme', next)
    } catch {
      /* storage unavailable: theme still applies for this visit */
    }
    // index.css fades the colours. The view transition is for the daily art, which
    // is redrawn rather than restyled, so needs cross-fading as an image.
    if (document.startViewTransition) {
      document.startViewTransition(() => flushSync(() => setSaved(next)))
    } else {
      setSaved(next)
    }
  }, [theme])

  return { theme, toggle }
}

function resolvedTheme(): Theme {
  if (import.meta.env.SSR) return 'light'
  const t = document.documentElement.dataset.theme
  return t === 'light' || t === 'dark' ? t : systemTheme()
}

/** The theme currently on screen, tracking both the toggle and the OS setting. */
export function useResolvedTheme(): Theme {
  const [theme, setTheme] = useState<Theme>(resolvedTheme)
  useEffect(() => {
    const update = () => setTheme(resolvedTheme())
    const mq = window.matchMedia(query)
    mq.addEventListener('change', update)
    const mo = new MutationObserver(update)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => {
      mq.removeEventListener('change', update)
      mo.disconnect()
    }
  }, [])
  return theme
}
