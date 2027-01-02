import { parseDay } from '../date'
import type { Thought } from '../thoughts'

const FORMAT = new Intl.DateTimeFormat('en-AU', { dateStyle: 'long' })

export function ThoughtMeta({ thought }: { thought: Thought }) {
  return (
    <p className="thought-meta">
      <time dateTime={thought.date}>{FORMAT.format(parseDay(thought.date))}</time>
      {' · '}
      {thought.topic}
    </p>
  )
}
