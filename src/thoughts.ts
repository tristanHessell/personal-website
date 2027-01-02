export type Area = {
  /** The end of its address, and the name of its file: src/thoughts/<slug>.md */
  slug: string
  title: string
  /** Shown in the list of areas, search results and link previews. */
  description: string
}

/** One dated thought, read from an area's file by plugins/thoughts.ts. */
export type Thought = {
  /** The day it was written, as "YYYY-MM-DD". */
  date: string
  titleHtml: string
  /** Struck through: kept, but no longer what I think. */
  outdated: boolean
  html: string
}

/** In the order they are listed. How to add a thought is in the README. */
export const AREAS: Area[] = [
  {
    slug: 'software-programming',
    title: 'Software programming',
    description: 'Thoughts on writing and looking after code.',
  },
  {
    slug: 'agent-driven-development',
    title: 'Agent-driven development',
    description: 'Thoughts on building software with AI agents.',
  },
  {
    slug: 'team-management',
    title: 'Team management',
    description: 'Thoughts on leading and managing teams.',
  },
]

export const areaPath = (a: Area) => `/thoughts/${a.slug}` as const
