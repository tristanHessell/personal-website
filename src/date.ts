/** "YYYY-MM-DD" in local time, as used by <input type="date">. */
export function dayValue(d: Date) {
  const y = String(d.getFullYear()).padStart(4, '0')
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
