import type { ReactNode } from 'react'

/**
 * For content that depends on the visitor's date or needs a canvas. The static
 * HTML gets the fallback, so it never shows the build date as today.
 */
export function BrowserOnly({ fallback, children }: { fallback?: ReactNode; children: ReactNode }) {
  return import.meta.env.SSR ? fallback : children
}
