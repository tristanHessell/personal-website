export const GITHUB_URL = 'https://github.com/tristanhessell'
export const LINKEDIN_URL = 'https://www.linkedin.com/in/tristan-hessell'

// Reversed base64, so the address never appears as plain text in this repo or
// the built site. This deters scrapers; it is not a secret.
const ENCODED_EMAIL = '==QbvNmLslWYtdGQsxWZzNXZo5ibhR3cpJHd'

export function decodeEmail() {
  return atob([...ENCODED_EMAIL].reverse().join(''))
}
