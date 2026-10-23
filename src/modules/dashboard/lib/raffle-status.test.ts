import assert from 'node:assert/strict'
import { test } from 'node:test'
import { labels } from './admin'
import { statusLabel } from './raffle-editor'
import { raffleStatusLabels } from './raffle-status'

const expectedRaffleLabels = {
  draft: 'Borrador',
  active: 'Activa',
  scheduled: 'Programada',
  paused: 'Pausada',
  closed: 'Cerrada',
  drawn: 'Sorteada',
  archived: 'Archivada',
}

test('catalog contains only canonical raffle labels', () => {
  assert.deepEqual(raffleStatusLabels, expectedRaffleLabels)
})

test('admin and editor preserve every canonical raffle label', () => {
  for (const [status, label] of Object.entries(expectedRaffleLabels)) {
    assert.equal(labels[status], label)
    assert.equal(statusLabel(status), label)
  }
})

test('purchase and inventory labels remain administrative, not raffle labels', () => {
  const otherLabels = {
    awaiting_proof: 'Sin comprobante',
    reviewing: 'Por confirmar',
    paid: 'Confirmado',
    rejected: 'Rechazado',
    expired: 'Vencido',
    cancelled: 'Cancelado',
    available: 'Disponible',
    blocked: 'Bloqueado',
    reserved: 'Reservado',
    sold: 'Vendido',
  }
  assert.deepEqual(labels, { ...expectedRaffleLabels, ...otherLabels })
  for (const status of Object.keys(otherLabels)) {
    assert.equal(statusLabel(status), status)
  }
})

test('unknown and contextual labels retain their existing fallbacks', () => {
  for (const status of ['', 'unknown', 'ACTIVE', 'ended', 'Terminada']) {
    assert.equal(labels[status], undefined)
    assert.equal(statusLabel(status), status)
  }
})
