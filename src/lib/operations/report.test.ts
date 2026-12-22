import test from 'node:test'
import assert from 'node:assert/strict'
import { describeUnexpected } from './report'

test('unexpected errors keep class, code and location but never message contents', () => {
  const cause = Object.assign(new Error('timeout +525512345678'), {
    code: 'ECONNRESET',
  })
  const entry = describeUnexpected(
    'http',
    new Error('Failed query\nparams: secret@example.invalid\n at secret@example.invalid cita:10:30', { cause }),
  )
  assert.equal(entry.code, 'UNEXPECTED_ERROR')
  assert.equal(entry.scope, 'http')
  assert.equal(entry.name, 'Error')
  assert.equal(entry.cause, 'ECONNRESET')
  assert.ok(entry.at.length > 0)
  assert.doesNotMatch(JSON.stringify(entry), /secret@|5512345678|Failed query/)
})
test('non-error values and free-text codes are not copied', () => {
  assert.deepEqual(describeUnexpected('x', 'secret'), {
    code: 'UNEXPECTED_ERROR',
    scope: 'x',
    name: 'string',
    at: [],
  })
  const odd = Object.assign(new Error('x'), { code: 'has spaces a@b.c' })
  assert.equal(describeUnexpected('x', odd).cause, undefined)
})
