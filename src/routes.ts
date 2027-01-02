import { thoughtPath, THOUGHTS } from './thoughts.ts'

/** Every page except the individual thoughts, which are listed in thoughts.ts. */
const PAGES = {
  '/': {
    title: 'Home',
    description:
      'Tristan Hessell is a software engineer who builds fast, robust and accessible things for the web.',
  },
  '/about': {
    title: 'About',
    description:
      'About Tristan Hessell, a software engineer working in TypeScript and React: what I do, how I work and how to get in touch.',
  },
  '/art': {
    title: 'Generative art',
    description:
      'Art made by code: a new generative still, animation, 3D animation and soundtrack for every day, each grown from the date.',
  },
  '/projects': {
    title: 'Projects',
    description:
      "Small things Tristan Hessell has built for fun, including a voice changer and charts of Star Trek's alien species.",
  },
  '/projects/13': {
    title: '13: say it like Anthony Hudson',
    description:
      'Say "thirteen" into your microphone and hear it reshaped to sound like Anthony Hudson shouting "13". Runs entirely in your browser.',
  },
  '/thoughts': {
    title: 'Thoughts',
    description:
      'What Tristan Hessell thinks about programming, agent-driven development, managing teams and other parts of building software.',
  },
  '/puzzles': {
    title: 'Puzzles',
    description: 'Small puzzles to play in your browser, with a new board every day.',
  },
  '/puzzles/magnet-tiles': {
    title: 'Magnet tiles',
    description:
      'A daily sliding puzzle: move the magnetic tiles until each colour is in one piece, without letting the group come apart.',
  },
} as const

export type PagePath = keyof typeof PAGES
export type Path = PagePath | ReturnType<typeof thoughtPath>

/**
 * Every page's path, title and description. The build writes an HTML file and a
 * sitemap entry for each of these, and the tests visit them all, so a page
 * added here needs nothing else.
 */
export const ROUTES: Record<Path, { title: string; description: string }> = {
  ...PAGES,
  ...Object.fromEntries(THOUGHTS.map((t) => [thoughtPath(t), t])),
}

export const isPagePath = (path: string): path is PagePath => Object.hasOwn(PAGES, path)
export const isPath = (path: string): path is Path => Object.hasOwn(ROUTES, path)
