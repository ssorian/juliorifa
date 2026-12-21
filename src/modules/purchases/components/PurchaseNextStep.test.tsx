import test from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { PurchaseNextStep } from './PurchaseNextStep'
import type { PurchaseDTO } from '../types'

const purchase: PurchaseDTO = {
  id: 'order', raffleId: 'raffle', status: 'awaiting_proof', tickets: [0],
  priceCents: 12345, subtotalCents: 12345, totalCents: 12345, feeBps: 0, feeCents: 0,
  createdAt: '2026-01-01T00:00:00Z', expiresAt: '2026-01-02T00:00:00Z',
  proofReceivedAt: null, reviewedAt: null,
  paymentInstructions: { bank: 'Banco', beneficiary: 'Titular', account: '123', instructions: '' },
}
const render = (p = purchase, seconds: number | null = 60) =>
  renderToStaticMarkup(<PurchaseNextStep purchase={p} seconds={seconds} />)

test('next step uses saved amount and deadline without claiming payment confirmation', () => {
  const html = render()
  assert.match(html, /aria-label="Siguiente paso"/)
  assert.match(html, /Transfiere y sube tu comprobante/)
  assert.match(html, /123[.,]45/)
  assert.match(html, /1 ene 2026, 18:00/)
  assert.match(html, /no confirma el pago/)
  assert.doesNotMatch(html, /<button|<input/)
})
test('next step links straight to the upload form only when uploading is allowed', () => {
  const link = renderToStaticMarkup(<PurchaseNextStep purchase={purchase} seconds={60} uploadHref="#comprobante" />)
  assert.match(link, /<a[^>]*href="#comprobante"[^>]*>Subir comprobante<\/a>/)
  assert.doesNotMatch(link, /formulario de abajo/)
  assert.doesNotMatch(render(), /href="#comprobante"/)
  assert.doesNotMatch(renderToStaticMarkup(<PurchaseNextStep purchase={purchase} seconds={0} uploadHref="#comprobante" />), /href="#comprobante"/)
})
test('unknown or elapsed deadline never invites a new transfer', () => {
  assert.match(render(purchase, null), /Consultando plazo/)
  assert.match(render(purchase, 0), /Plazo vencido/)
  for (const seconds of [null, 0]) assert.doesNotMatch(render(purchase, seconds), /Transfiere y sube/)
})
test('empty destinations never revive legacy instructions', () => {
  assert.match(render({ ...purchase, paymentMethods: [] }), /Contacta al organizador/)
  assert.doesNotMatch(render({ ...purchase, paymentMethods: [] }), /Transfiere y sube/)
  assert.match(render({ ...purchase, paymentInstructions: null }), /Contacta al organizador/)
})
test('reviewing remains pending after deadline; only paid is confirmed', () => {
  const html = render({ ...purchase, status: 'reviewing' }, 0)
  assert.match(html, /Esperando revisión/)
  assert.match(html, /no confirma el pago/)
  assert.doesNotMatch(html, /Pago confirmado|Plazo vencido|Transfiere y sube/)
  assert.match(render({ ...purchase, status: 'paid' }, 0), /Pago confirmado/)
  for (const status of ['expired', 'cancelled', 'rejected'] as const) {
    assert.match(render({ ...purchase, status }, 0), /no participan/)
    assert.doesNotMatch(render({ ...purchase, status }, 0), /Transfiere y sube|Pago confirmado/)
  }
})
