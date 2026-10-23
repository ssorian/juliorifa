import { labels } from '../lib/admin'

export function StatusPill({
  status,
  label,
  color,
}: {
  status: string
  label?: string
  color?: string
}) {
  const statusColor =
    color ??
    (['reviewing', 'awaiting_proof'].includes(status)
      ? 'pending'
      : ['rejected', 'expired'].includes(status)
        ? 'cancelled'
        : status)
  return (
    <span className={'status-pill ' + statusColor}>
      {label ?? (labels[status] as string | undefined) ?? status}
    </span>
  )
}
