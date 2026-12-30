import { addDays, dayValue, MAX_DAY, MIN_DAY, parseDay } from '../date'

type Props = { date: Date; today: Date; onChange: (date: Date) => void }

/**
 * Buttons to step between days, and a date field to jump to any day.
 *
 * Unavailable buttons use aria-disabled and stay on the page: hiding or
 * disabling the button someone just pressed would lose their keyboard focus.
 */
export function DayPicker({ date, today, onChange }: Props) {
  const isToday = dayValue(date) === dayValue(today)
  const isFirst = dayValue(date) === MIN_DAY
  const isLast = dayValue(date) === MAX_DAY

  return (
    <>
      <div className="actions" role="group" aria-label="Browse other days">
        <button
          type="button"
          className="button button-secondary"
          onClick={() => !isFirst && onChange(addDays(date, -1))}
          aria-disabled={isFirst}
        >
          Previous day
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => !isLast && onChange(addDays(date, 1))}
          aria-disabled={isLast}
        >
          Next day
        </button>
        <button
          type="button"
          className="button"
          onClick={() => !isToday && onChange(today)}
          aria-disabled={isToday}
        >
          Back to today
        </button>
      </div>
      <label className="day-picker">
        Jump to day
        <input
          type="date"
          min={MIN_DAY}
          max={MAX_DAY}
          value={dayValue(date)}
          onChange={(e) => {
            // Empty while the date is incomplete; invalid if typed out of range.
            if (e.target.value && e.target.validity.valid) onChange(parseDay(e.target.value))
          }}
        />
      </label>
    </>
  )
}
