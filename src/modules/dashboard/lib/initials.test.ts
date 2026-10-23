import test from 'node:test'
import assert from 'node:assert/strict'
import { initials as compatibleInitials } from '../components/PurchaseRows'
import { initials } from './initials'

test('initials preserves whitespace, two-token and Unicode behavior', () => {
  assert.equal(initials, compatibleInitials)
  for (const [name, expected] of [
    ['', ''],
    ['Ana', 'A'],
    ['Ana María López', 'AM'],
    [' Ana María', 'A'],
    ['   ', ''],
    ['ana\tmaría', 'AM'],
    ['élise niño', 'ÉN'],
    ['ß alfa', 'SSA'],
  ]) {
    assert.equal(initials(name), expected)
  }
})
