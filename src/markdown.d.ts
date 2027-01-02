/** Markdown is turned into HTML by the plugin in vite.config.ts. */
declare module '*.md' {
  const html: string
  export default html
}
