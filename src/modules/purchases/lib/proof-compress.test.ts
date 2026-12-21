import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  PROOF_MAX_BYTES,
  needsCompression,
  prepareProof,
  shrinkWith,
} from './proof-compress'

const blob = (size: number) => new Blob([new Uint8Array(size)], { type: 'image/jpeg' })

test('only oversized images are compressed; PDFs and small files pass through', () => {
  assert.equal(needsCompression({ type: 'image/jpeg', size: PROOF_MAX_BYTES + 1 }), true)
  assert.equal(needsCompression({ type: 'image/png', size: PROOF_MAX_BYTES + 1 }), true)
  assert.equal(needsCompression({ type: 'image/jpeg', size: PROOF_MAX_BYTES }), false)
  assert.equal(needsCompression({ type: 'application/pdf', size: PROOF_MAX_BYTES + 1 }), false)
  assert.equal(needsCompression({ type: 'text/html', size: PROOF_MAX_BYTES + 1 }), false)
})

test('shrink steps down until the result fits the server limit', async () => {
  const calls: Array<[number, number]> = []
  const result = await shrinkWith(async (side, quality) => {
    calls.push([side, quality])
    return blob(calls.length < 3 ? PROOF_MAX_BYTES + 10 : 1000)
  })
  assert.equal(result?.size, 1000)
  assert.equal(calls.length, 3)
  assert.ok(calls[1][0] < calls[0][0], 'each step reduces the dimension')
})

test('shrink gives up instead of returning an oversized or empty blob', async () => {
  assert.equal(await shrinkWith(async () => blob(PROOF_MAX_BYTES + 1)), null)
  assert.equal(await shrinkWith(async () => blob(0)), null)
  assert.equal(await shrinkWith(async () => null), null)
})

test('prepareProof keeps validation for files it does not compress', async () => {
  const pdf = new File([new Uint8Array(PROOF_MAX_BYTES + 1)], 'a.pdf', { type: 'application/pdf' })
  assert.ok('error' in (await prepareProof(pdf)))
  const html = new File(['x'], 'a.html', { type: 'text/html' })
  assert.ok('error' in (await prepareProof(html)))
  const png = new File([new Uint8Array(10)], 'a.png', { type: 'image/png' })
  const ok = await prepareProof(png)
  assert.ok('file' in ok && ok.file === png)
})

test('prepareProof returns a renamed JPEG when compression succeeds', async () => {
  const big = new File([new Uint8Array(PROOF_MAX_BYTES + 1)], 'IMG_1.PNG', { type: 'image/png' })
  const out = await prepareProof(big, async () => blob(2048))
  assert.ok('file' in out)
  assert.equal(out.file.type, 'image/jpeg')
  assert.equal(out.file.name, 'IMG_1.jpg')
  assert.equal(out.file.size, 2048)
  const failed = await prepareProof(big, async () => null)
  assert.ok('error' in failed)
})
