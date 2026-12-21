import test from 'node:test'
import assert from 'node:assert/strict'
import { isProofKeyFor, proofObjectKey } from './proof-key'
import { assertObjectKey } from './supabase'

const raffle = '0b6c5a8e-1d2f-4c3b-9a7e-5f4d3c2b1a09'
const other = '7e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b'
const asset = '3f2504e0-4f89-41d3-9a0c-0305e82c3301'

test('new proofs live in a per-raffle folder of the same bucket', () => {
  assert.equal(proofObjectKey(raffle, asset), `proofs/${raffle}/${asset}`)
  assert.doesNotThrow(() => assertObjectKey(proofObjectKey(raffle, asset), 'proof'))
})

test('legacy flat proof keys remain valid; mismatched raffle or asset is rejected', () => {
  assert.equal(isProofKeyFor(`proofs/${raffle}/${asset}`, raffle, asset), true)
  assert.equal(isProofKeyFor(`proofs/${asset}`, raffle, asset), true)
  assert.equal(isProofKeyFor(`proofs/${other}/${asset}`, raffle, asset), false)
  assert.equal(isProofKeyFor(`proofs/${raffle}/${other}`, raffle, asset), false)
  assert.equal(isProofKeyFor(`proofs/${raffle}/${asset}/x`, raffle, asset), false)
  assert.equal(isProofKeyFor(`images/${asset}`, raffle, asset), false)
})

test('object key shape: traversal and extra segments are rejected', () => {
  for (const key of [
    `proofs/${asset}`,
    `proofs/${raffle}/${asset}`,
  ])
    assert.doesNotThrow(() => assertObjectKey(key, 'proof'))
  for (const key of [
    `proofs/../${asset}`,
    `proofs/${raffle}/../${asset}`,
    `proofs/${raffle}/${raffle}/${asset}`,
    `proofs/${raffle}/`,
    `images/${raffle}/${asset}`,
  ])
    assert.throws(() => assertObjectKey(key, 'proof'), /INVALID_ASSET/)
  assert.throws(() => assertObjectKey(`images/${raffle}/${asset}`, 'image'), /INVALID_ASSET/)
})
