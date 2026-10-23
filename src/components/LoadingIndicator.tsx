/** A quiet visual indicator with a descriptive label for assistive technology. */
export function LoadingIndicator({
  label = 'Cargando…',
  inline = false,
}: {
  label?: string
  inline?: boolean
}) {
  return (
    <span
      className={`loading-indicator${inline ? ' loading-indicator--inline' : ''}`}
      role="status"
      aria-label={label}
    >
      <span className="loading-indicator__spinner" aria-hidden="true" />
    </span>
  )
}
