/** Box with an arrow leaving it, plus the same message for screen readers. */
export function NewTabIcon() {
  return (
    <>
      <svg className="new-tab-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24">
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9"
        />
      </svg>
      <span className="visually-hidden"> (opens in a new tab)</span>
    </>
  )
}
