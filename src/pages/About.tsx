export function About() {
  return (
    <article className="prose" aria-labelledby="about-title">
      <h1 id="about-title">About me</h1>
      <p className="lede">
        I'm Tristan, a software developer who enjoys turning ideas into
        reliable, accessible software.
      </p>

      <h2>What I do</h2>
      <p>
        I work across the stack, with a soft spot for the front end: building
        interfaces in TypeScript and React, and paying close attention to the
        details that make a product pleasant to use.
      </p>

      <h2>How I work</h2>
      <ul>
        <li>Accessibility is a requirement, not an afterthought.</li>
        <li>Small, well-tested changes beat big rewrites.</li>
        <li>Clear writing is as important as clear code.</li>
      </ul>

      <h2>Get in touch</h2>
      <p>
        The best way to reach me is through{' '}
        <a href="https://github.com/tristanhessell">my GitHub profile</a>.
      </p>
    </article>
  )
}
