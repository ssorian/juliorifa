import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:net'
import type { AddressInfo, Socket } from 'node:net'
import { createPool } from './pool'

const message = (type: string, body: Buffer) => {
  const head = Buffer.alloc(5)
  head.write(type)
  head.writeInt32BE(body.length + 4, 1)
  return Buffer.concat([head, body])
}
const ready = message('Z', Buffer.from('T'))

// Minimal PostgreSQL handshake on loopback: enough to drop a live connection.
async function fakePostgres() {
  const sockets: Socket[] = []
  const server = createServer((socket) => {
    sockets.push(socket)
    let started = false
    socket.on('error', () => {})
    socket.on('data', () => {
      socket.write(
        started
          ? Buffer.concat([message('C', Buffer.from('BEGIN\0')), ready])
          : Buffer.concat([message('R', Buffer.alloc(4)), ready]),
      )
      started = true
    })
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as AddressInfo
  return { url: `postgres://u:p@127.0.0.1:${port}/db`, server, sockets }
}
const settle = () => new Promise((done) => setTimeout(done, 50))

for (const state of ['inside a transaction', 'while idle'])
  test(`a connection dropped ${state} is reported once and does not crash`, async () => {
    const fake = await fakePostgres()
    const errors: Error[] = []
    const pool = createPool(fake.url, (error) => errors.push(error))
    try {
      const client = await pool.connect()
      await client.query('BEGIN')
      if (state === 'while idle') client.release()
      fake.sockets[0].destroy()
      await settle()
      assert.equal(errors.length, 1)
      if (state !== 'while idle') {
        await assert.rejects(client.query('SELECT 1'))
        client.release(true)
      }
      const next = await pool.connect()
      await next.query('BEGIN')
      next.release()
      assert.equal(fake.sockets.length, 2, 'the pool reconnects')
    } finally {
      // Not awaited: a client left out by a failure would hang the run.
      void pool.end()
      for (const socket of fake.sockets) socket.destroy()
      fake.server.close()
    }
  })
test('missing configuration never reaches another database', () => {
  const pool = createPool(undefined, () => {})
  assert.match(String(pool.options.connectionString), /\.invalid\//)
  assert.ok(pool.options.connectionTimeoutMillis! > 0)
})
