/** "YYYY-MM-DD" in local time, as used by <input type="date">. */
export function dayValue(d: Date) {
  const y = String(d.getFullYear()).padStart(4, '0')
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** The range an <input type="date"> can hold with a four-digit year. */
export const MIN_DAY = '0001-01-01'
export const MAX_DAY = '9999-12-31'

/** Local midnight on a "YYYY-MM-DD" day. */
export function parseDay(value: string) {
  const [y, m, d] = value.split('-').map(Number)
  const x = new Date(2000, 0, 1)
  // Not new Date(y, m, d), which reads the years 0 to 99 as 1900 to 1999.
  x.setFullYear(y, m - 1, d)
  return x
}

export function addDays(d: Date, n: number) {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}
