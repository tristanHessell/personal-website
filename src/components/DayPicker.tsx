import { addDays, dayValue, MAX_DAY, MIN_DAY, parseDay } from '../date'

type Props = { date: Date; today: Date; onChange: (date: Date) => void }

/** Buttons to step between days, and a date field to jump to any day. */
export function DayPicker({ date, today, onChange }: Props) {
  const isToday = dayValue(date) === dayValue(today)

  return (
    <>
      <div className="actions" role="group" aria-label="Browse other days">
        <button
          type="button"
          className="button button-secondary"
          onClick={() => onChange(addDays(date, -1))}
          disabled={dayValue(date) === MIN_DAY}
        >
          Previous day
        </button>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => onChange(addDays(date, 1))}
          disabled={dayValue(date) === MAX_DAY}
        >
          Next day
        </button>
        {!isToday && (
          <button type="button" className="button" onClick={() => onChange(today)}>
            Back to today
          </button>
        )}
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
