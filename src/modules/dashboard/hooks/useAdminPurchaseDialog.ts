import { useState } from 'react'
import {
  adminPurchase,
  purchaseAudit,
  cancelAdminReservation,
} from '../../purchases/server'
import { useAdminQuery, useAdminAction } from './useAdmin'
import { canReview } from '../lib/admin'
import { purchaseBanks } from '../lib/purchase-presentation'
import { money } from '../../../lib/utils/money'

export function useAdminPurchaseDialog(id: string) {
  const query = useAdminQuery('purchase', id, () =>
      adminPurchase({ data: { id } }),
    ),
    audit = useAdminQuery('audit', id, () => purchaseAudit({ data: { id } })),
    action = useAdminAction()
  const [reason, setReason] = useState('')
  const order = query.data
  async function review(target: 'approve' | 'reject') {
    if (
      query.isFetching ||
      action.busy ||
      !order ||
      !canReview(order) ||
      !order.proofVerified ||
      !reason.trim()
    )
      return
    if (
      !window.confirm(
        `${target === 'approve' ? 'APROBAR' : 'RECHAZAR'} compra ${id}. Importe snapshot ${money(order.totalCents)}, banco ${purchaseBanks(order)}. ${target === 'reject' ? 'Se liberarán los boletos.' : 'Solo confirmo tras verificar la transferencia y el comprobante.'}`,
      )
    )
      return
    await action.run(
      async () => {
        const response = await fetch(`/api/purchases/${id}/${target}`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: reason.trim() }),
        })
        const result = await response.json()
        if (!response.ok)
          throw new Error(result.error ?? 'No se pudo revisar la compra.')
        if (result.status !== (target === 'approve' ? 'paid' : 'rejected'))
          throw new Error(
            `El servidor conserva estado ${result.status}. Actualiza el detalle.`,
          )
        setReason('')
        return result
      },
      target === 'approve'
        ? 'Pago confirmado en servidor.'
        : 'Compra cancelada y boletos liberados. Historia conservada.',
    )
  }
  function cancel(reservation: NonNullable<typeof query.data>) {
    if (
      query.isFetching ||
      action.busy ||
      !reason.trim() ||
      reservation.status !== 'awaiting_proof'
    )
      return
    if (window.confirm('Cancelar esta reserva y liberar sus boletos?'))
      void action.run(async () => {
        const result = await cancelAdminReservation({
          data: { id, reason: reason.trim() },
        })
        if (!['cancelled', 'expired'].includes(result.status))
          throw new Error('El servidor no confirmó la cancelación.')
        setReason('')
        return result
      }, 'Reserva cancelada o vencida; boletos liberados.')
  }
  function refresh() {
    void query.refetch()
    void audit.refetch()
  }
  return {
    query,
    audit,
    action,
    reason,
    setReason,
    order,
    review,
    cancel,
    refresh,
  }
}
