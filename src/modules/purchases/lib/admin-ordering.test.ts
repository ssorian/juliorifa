import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { eq } from 'drizzle-orm'
import { testDatabase } from '../db/testing'
import { purchases } from '../../../db/schema'
import { adminPurchaseListInput } from '../schemas'
import { adminListInput } from '../../raffles/schemas/backend'

test('purchase ordering defaults newest and rejects unknown sort without expanding other lists', () => {
  assert.equal(adminPurchaseListInput.parse({}).sort, 'newest')
  assert.equal(adminPurchaseListInput.parse({ sort: 'review_oldest' }).sort, 'review_oldest')
  assert.equal(adminPurchaseListInput.safeParse({ sort: 'oldest' }).success, false)
  assert.equal(adminListInput.safeParse({ sort: 'review_oldest' }).success, false)
})

if (!process.execArgv.includes('--experimental-test-module-mocks')) {
  test('admin review ordering in isolated PGlite', () => {
    const child = spawnSync(process.execPath, ['--experimental-test-module-mocks', '--import', 'tsx', '--test', fileURLToPath(import.meta.url)], {
      encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined },
    })
    assert.equal(child.status, 0, child.stdout + child.stderr)
    assert.match(child.stdout, /review queue orders before pagination/)
  })
} else {
  const f = await testDatabase()
  mock.module('@tanstack/react-start/server-only', { namedExports: {} })
  mock.module('../../../db/index.ts', { namedExports: { db: f.database } })
  let allowed = true
  mock.module('../../auth/services/authorization.ts', { namedExports: {
    requireAdmin: async () => { if (!allowed) throw Error('FORBIDDEN'); return { id: 'a' } },
    requireUser: async () => ({ id: 'u' }), requireClient: async () => ({ id: 'u' }),
  } })
  const { list } = await import('../services')
  test('review queue orders before pagination, with stable ties, nulls and filters', async () => {
    try {
      const r = await f.raffle()
      const other = await f.raffle()
      const a = await f.order(r.id, 'reviewing', [0])
      const b = await f.order(r.id, 'reviewing', [1])
      const c = await f.order(r.id, 'reviewing', [2])
      const legacy = await f.order(r.id, 'reviewing', [3])
      const paid = await f.order(r.id, 'paid', [4])
      const cancelled = await f.order(r.id, 'cancelled', [5])
      await f.order(other.id, 'reviewing', [0])
      for (const [order, createdAt, proofReceivedAt] of [
        [a, 300, 50], [b, 200, 50], [c, 100, 100], [legacy, 400, null],
        [paid, 600, 100], [cancelled, 500, null],
      ] as const) {
        await f.database.update(purchases).set({ createdAt: new Date(createdAt), proofReceivedAt: proofReceivedAt === null ? null : new Date(proofReceivedAt) }).where(eq(purchases.id, order.id))
      }
      const filters = adminPurchaseListInput.parse({ raffleId: r.id, sort: 'review_oldest' })
      const expected = [a.id, b.id].sort().concat(c.id, legacy.id, paid.id, cancelled.id)
      assert.deepEqual((await list(0, 2, true, filters)).map(x => x.id), expected.slice(0, 2))
      assert.deepEqual((await list(2, 2, true, filters)).map(x => x.id), expected.slice(2, 4))
      assert.deepEqual((await list(4, 2, true, filters)).map(x => x.id), expected.slice(4))
      assert.deepEqual((await list(0, 8, true, { ...filters, status: 'reviewing' })).map(x => x.id), expected.slice(0, 4))
      assert.deepEqual(await list(0, 8, true, { ...filters, search: 'not found' }), [])
      assert.deepEqual((await list(0, 8, true, { ...filters, sort: 'newest' })).map(x => x.id), [paid.id, cancelled.id, legacy.id, a.id, b.id, c.id])
      allowed = false
      await assert.rejects(list(0, 8, true, filters), /FORBIDDEN/)
    } finally { await f.pg.close() }
  })
}
