import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { StatusPill as LegacyStatusPill } from './PurchaseRows'
import { StatusPill } from './StatusPill'
import { RaffleEditorPreview } from './RaffleEditorPreview'

test('purchase rows retains the compatible StatusPill export', () => {
  assert.equal(LegacyStatusPill, StatusPill)
})

test('contextual label preserves color and may be empty', () => {
  assert.equal(
    renderToStaticMarkup(<StatusPill status="closed" label="Terminada" />),
    '<span class="status-pill closed">Terminada</span>',
  )
  assert.equal(
    renderToStaticMarkup(<StatusPill status="closed" label="" />),
    '<span class="status-pill closed"></span>',
  )
})

const states = [
  ['awaiting_proof', 'pending', 'Sin comprobante'],
  ['reviewing', 'pending', 'Por confirmar'],
  ['paid', 'paid', 'Confirmado'],
  ['cancelled', 'cancelled', 'Cancelado'],
  ['rejected', 'cancelled', 'Rechazado'],
  ['expired', 'cancelled', 'Vencido'],
  ['draft', 'draft', 'Borrador'],
  ['active', 'active', 'Activa'],
  ['scheduled', 'scheduled', 'Programada'],
  ['paused', 'paused', 'Pausada'],
  ['closed', 'closed', 'Cerrada'],
  ['drawn', 'drawn', 'Sorteada'],
  ['archived', 'archived', 'Archivada'],
  ['unknown', 'unknown', 'unknown'],
  ['Terminada', 'Terminada', 'Terminada'],
  ['', '', ''],
] as const

for (const [status, color, label] of states) {
  test(`status pill preserves markup for ${status || 'empty status'}`, () => {
    assert.equal(
      renderToStaticMarkup(<StatusPill status={status} />),
      `<span class="status-pill ${color}">${label}</span>`,
    )
  })
}

const fields = {
  title: '',
  description: '',
  price: '25',
  count: '10',
  start: '0',
  cost: '0',
  expenses: '0',
}

for (const [status, label] of [
  ['draft', 'Borrador'],
  ['active', 'Activa'],
  ['scheduled', 'Programada'],
  ['paused', 'Pausada'],
  ['closed', 'Cerrada'],
  ['drawn', 'Sorteada'],
  ['archived', 'Archivada'],
  ['unknown', 'unknown'],
  ['Terminada', 'Terminada'],
  ['reviewing', 'reviewing'],
  ['paid', 'paid'],
]) {
  test(`preview preserves contextual label and raw class for ${status}`, () => {
    const html = renderToStaticMarkup(
      <RaffleEditorPreview fields={{ ...fields, status }} />,
    )
    assert.ok(
      html.includes(`<span class="status-pill ${status}">${label}</span>`),
    )
  })
}
