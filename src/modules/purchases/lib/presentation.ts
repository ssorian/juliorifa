import type { PurchaseStatus } from '../domain'

export const ownKey = (userId: string, kind: string, id = '') =>
  ['own-purchases', userId, kind, id] as const
export function statusLabel(status: PurchaseStatus) {
  return {
    awaiting_proof: 'Sin comprobante',
    reviewing: 'Por confirmar',
    paid: 'Confirmado',
    rejected: 'Rechazado — boletos liberados',
    expired: 'Vencido — boletos liberados',
    cancelled: 'Cancelado',
  }[status]
}
export function auditLabel(type: string) {
  const labels: Record<string, string> = {
    reserved: 'Apartado creado',
    reviewing: 'Comprobante recibido',
    paid: 'Pago confirmado',
    approved: 'Pago confirmado',
    winner: 'Boleto ganador',
    cancelled: 'Apartado cancelado',
    rejected: 'Pago rechazado',
    expired: 'Apartado vencido',
  }
  return Object.hasOwn(labels, type) ? labels[type] : type
}
/** Bank data stays as history, but only an unpaid live reservation may ask for money. */
export function paymentClosedNotice(status: PurchaseStatus) {
  if (status === 'awaiting_proof') return null
  return status === 'reviewing' || status === 'paid'
    ? 'Solo consulta: ya recibimos tu comprobante. No vuelvas a transferir por este apartado.'
    : 'Solo consulta: este apartado ya no está vigente y sus boletos se liberaron. No transfieras por él.'
}
/** Only text written by a person is a reason; internal markers are hidden. */
export function auditReason(reason: string | null) {
  return reason &&
    ![
      'Proof received',
      'proof_received',
      'cancelled',
      'crypto-randomInt-v1',
      'automatic:crypto-randomInt-v1',
    ].includes(reason)
    ? reason
    : null
}
export function purchaseFlags(
  status: PurchaseStatus,
  expires: string,
  now: number | null,
) {
  const active =
    status === 'awaiting_proof' && now !== null && now < Date.parse(expires)
  return {
    upload: active,
    cancel: active,
    paid: status === 'paid',
    retained: status === 'reviewing',
  }
}
export function safePurchaseId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    )
  )
}
