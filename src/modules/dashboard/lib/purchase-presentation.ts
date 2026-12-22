import { labels } from './admin'

export function purchaseDate(value: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return 'No disponible'
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City', dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23',
  }).format(new Date(value))
}

export function purchaseEvent(type: string) {
  return ({ reserved: 'Apartado creado', reviewing: 'Comprobante recibido',
    expired: 'Apartado vencido', paid: 'Pago confirmado', rejected: 'Compra rechazada',
    cancelled: 'Compra cancelada', approved: 'Pago confirmado', winner: 'Boleto ganador', proof_received: 'Comprobante recibido',
  } as Record<string, string>)[type] ?? labels[type] ?? type
}

const drawReasons = new Set(['crypto-randomInt-v1', 'automatic:crypto-randomInt-v1'])
export function purchaseReason(reason: string | null) {
  if (reason && drawReasons.has(reason)) return 'Selección aleatoria registrada.'
  return reason === 'proof_received' ? 'Comprobante recibido para revisión manual.' : reason ?? 'Sin motivo registrado'
}

/** Banks frozen in the purchase: new destinations replace the legacy instructions. */
export function purchaseBanks(order: {
  paymentMethods?: { bank: string }[] | null
  paymentInstructions: { bank: string } | null
}) {
  const banks = order.paymentMethods
    ? [...new Set(order.paymentMethods.map((method) => method.bank))]
    : order.paymentInstructions
      ? [order.paymentInstructions.bank]
      : []
  return banks.join(' o ') || 'No disponible'
}
