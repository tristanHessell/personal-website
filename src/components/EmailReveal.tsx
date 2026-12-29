import { useEffect, useRef, useState } from 'react'
import { decodeEmail } from '../contact'

/** Keeps the address out of the page until a visitor asks for it. */
export function EmailReveal() {
  const [email, setEmail] = useState<string | null>(null)
  const linkRef = useRef<HTMLAnchorElement>(null)

  // The button is replaced by the link, so move focus along with it.
  useEffect(() => {
    if (email) linkRef.current?.focus()
  }, [email])

  return email ? (
    <a ref={linkRef} className="email-link" href={`mailto:${email}`}>
      {email}
    </a>
  ) : (
    <button
      type="button"
      className="button"
      onClick={() => setEmail(decodeEmail())}
    >
      Show email address
    </button>
  )
}
