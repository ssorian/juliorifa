import test from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { PurchaseRows } from './PurchaseRows'
import type { PurchaseDTO } from '../../purchases/types'

const order: PurchaseDTO = {
  id: 'order', raffleId: 'raffle', status: 'reviewing', tickets: [0],
  priceCents: 100, subtotalCents: 100, totalCents: 100, feeBps: 0, feeCents: 0,
  createdAt: '2026-01-01T00:00:00Z', expiresAt: '2026-01-02T00:00:00Z',
  proofReceivedAt: '2026-01-03T20:15:00Z', reviewedAt: null, paymentInstructions: null,
}
const render = (purchase = order, compact = false) => renderToStaticMarkup(
  <PurchaseRows orders={[purchase]} compact={compact} onSelect={() => {}} />,
)
test('review rows show receipt date, never creation date as receipt or false receipt', () => {
  assert.match(render(), /Comprobante recibido: 3 ene 2026, 14:15 \(Ciudad de México\)/)
  assert.match(render({ ...order, proofReceivedAt: null }), /Sin fecha de recepción del comprobante/)
  assert.doesNotMatch(render({ ...order, status: 'awaiting_proof' }), /Comprobante recibido:|Sin fecha de recepción/)
  assert.doesNotMatch(render(order, true), /Comprobante recibido:|Sin fecha de recepción/)
})
