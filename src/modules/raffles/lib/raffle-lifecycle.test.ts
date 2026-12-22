import test from 'node:test'
import assert from 'node:assert/strict'
import { assertEditable, raffleLifecycle, assertArchivable } from './raffle-lifecycle'

const deadline = new Date('2026-01-01T00:00:00Z')
const now = new Date('2026-01-02T00:00:00Z')
test('completed is server-clock presentation, not sold-out or paused/scheduled', () => {
  for (const status of ['active', 'closed', 'drawn']) {
    assert.deepEqual(raffleLifecycle(status, deadline, now), { salesOpen: false, completed: true })
  }
  for (const status of ['paused', 'scheduled', 'draft', 'archived']) {
    assert.equal(raffleLifecycle(status, deadline, now).completed, false)
  }
  assert.equal(raffleLifecycle('active', deadline, deadline).completed, true)
  assert.equal(raffleLifecycle('active', now, deadline).salesOpen, true)
})
test('empty archive exception requires both dates and no paid, pending or inconsistent occupancy', () => {
  const empty = { drawAt: deadline, paid: false, pending: false, occupied: false }
  assertArchivable('active', deadline, now, false, empty)
  assertArchivable('paused', deadline, now, false, empty)
  for (const flag of ['paid', 'pending', 'occupied'] as const)
    assert.throws(() => assertArchivable('active', deadline, now, false, { ...empty, [flag]: true }))
  assert.throws(() => assertArchivable('active', deadline, now, false, { ...empty, drawAt: new Date(now.getTime() + 1) }))
  assert.throws(() => assertArchivable('active', new Date(now.getTime() + 1), now, false, empty))
  assert.throws(() => assertArchivable('draft', deadline, now, false, empty))
})
test('archive requires completed sale and actual result; archived retries remain safe', () => {
  assert.throws(() => assertArchivable('active', deadline, now, false))
  assert.throws(() => assertArchivable('drawn', now, deadline, true))
  assertArchivable('drawn', deadline, now, true)
  assertArchivable('archived', deadline, now, true)
})

const editPast = '2026-01-01T00:00:00.000Z'
const editFuture = '2026-03-01T00:00:00.000Z'
const editNow = Date.parse('2026-02-01T00:00:00.000Z')
const editable = (status: string, deadline: string) => ({
  status,
  salesDeadline: new Date(deadline),
})
const edit = (
  from: [string, string],
  to: [string, string],
  hasPurchases = false,
) =>
  assertEditable(
    editable(...from),
    { status: to[0], salesDeadline: to[1] },
    hasPurchases,
    editNow,
  )

test('a finished active raffle accepts content edits without reopening sales', () => {
  edit(['active', editPast], ['active', editPast], true)
  edit(['active', editPast], ['active', '2025-12-31T18:00:00-06:00'], true)
})
test('activating or moving a deadline into the past is still refused', () => {
  const refused = /DEADLINE_PASSED/
  assert.throws(() => edit(['draft', editPast], ['active', editPast]), refused)
  assert.throws(() => edit(['active', editFuture], ['active', editPast]), refused)
  assert.throws(() => edit(['closed', editPast], ['active', editPast]), refused)
  edit(['draft', editPast], ['active', editFuture])
})
test('a raffle with purchases cannot be hidden as a draft', () => {
  assert.throws(
    () => edit(['active', editFuture], ['draft', editFuture], true),
    /RAFFLE_HAS_PURCHASES/,
  )
  edit(['active', editFuture], ['draft', editFuture], false)
  edit(['draft', editFuture], ['draft', editFuture], true)
  edit(['active', editFuture], ['paused', editFuture], true)
})
