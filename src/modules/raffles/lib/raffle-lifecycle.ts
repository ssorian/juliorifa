import { DomainError } from '../../purchases/domain'

export function raffleLifecycle(status: string, deadline: Date, now: Date) {
  return {
    salesOpen: status === 'active' && now < deadline,
    completed: ['active', 'closed', 'drawn'].includes(status) && now >= deadline,
  }
}

/** Rules for editing an existing raffle; creation is validated separately. */
export function assertEditable(
  current: { status: string; salesDeadline: Date },
  next: { status: string; salesDeadline: string },
  hasPurchases: boolean,
  now: number,
) {
  const deadline = Date.parse(next.salesDeadline)
  // Re-saving an already finished active raffle (a typo, a photo) opens no sales.
  const unchanged =
    current.status === 'active' && deadline === current.salesDeadline.getTime()
  if (next.status === 'active' && deadline <= now && !unchanged)
    throw new DomainError('DEADLINE_PASSED')
  // A draft is hidden from buyers and cannot be drawn or archived.
  if (next.status === 'draft' && current.status !== 'draft' && hasPurchases)
    throw new DomainError('RAFFLE_HAS_PURCHASES')
}

export type ArchiveEvidence = { drawAt: Date; paid: boolean; pending: boolean; occupied: boolean; hasPurchases?: boolean; hasOccupancy?: boolean }

export function assertArchivable(status: string, deadline: Date, now: Date, hasResult: boolean, empty?: ArchiveEvidence) {
  if (status === 'archived') return
  if (!hasResult) {
    if (empty && empty.hasPurchases === false && empty.hasOccupancy === false &&
      ['active', 'closed', 'paused', 'scheduled', 'draft'].includes(status)) return
    if (!empty || !['active', 'closed', 'paused', 'scheduled'].includes(status) ||
      now < deadline || now < empty.drawAt || empty.paid || empty.pending || empty.occupied)
      throw new DomainError('DRAW_REQUIRED_BEFORE_ARCHIVE')
    return
  }
  if (status !== 'archived' && !raffleLifecycle(status, deadline, now).completed)
    throw new DomainError('SALES_NOT_COMPLETED')
}
