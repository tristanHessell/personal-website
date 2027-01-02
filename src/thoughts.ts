export type Thought = {
  /** The end of its address, and the name of its file: src/thoughts/<slug>.md */
  slug: string
  title: string
  /** Shown in the list of thoughts, search results and link previews. */
  description: string
  topic: 'Programming' | 'Agent-driven development' | 'Team management'
  /** The day it was published, as "YYYY-MM-DD". */
  date: string
}

/** In any order: the page sorts them. How to add one is in the README. */
export const THOUGHTS: Thought[] = []

export const thoughtPath = (t: Thought) => `/thoughts/${t.slug}` as const
