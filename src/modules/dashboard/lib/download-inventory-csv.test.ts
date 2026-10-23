import test from 'node:test'
import assert from 'node:assert/strict'
import { downloadInventoryCsv } from './download-inventory-csv'

test('CSV browser stubs preserve bytes, filename and delayed revocation order', async (t) => {
  const events: string[] = []
  let blob: Blob | undefined
  let revoke: (() => void) | undefined
  const anchor = {
    href: '',
    download: '',
    click: () => {
      events.push('click')
    },
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement: (tag: string) => {
        assert.equal(tag, 'a')
        events.push('anchor')
        return anchor
      },
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'document', original)
    else Reflect.deleteProperty(globalThis, 'document')
  })
  t.mock.method(URL, 'createObjectURL', (value: Blob) => {
    blob = value
    events.push('url')
    return 'blob:stub'
  })
  t.mock.method(URL, 'revokeObjectURL', (url: string) => {
    assert.equal(url, 'blob:stub')
    events.push('revoke')
  })
  t.mock.method(globalThis, 'setTimeout', ((
    callback: () => void,
    delay: number,
  ) => {
    assert.equal(delay, 1000)
    revoke = callback
    events.push('timer')
    return 1
  }) as any)
  const csv = 'number,state\r\n0,available\r\n'
  downloadInventoryCsv(csv, 'fixture')
  assert.deepEqual(events, ['url', 'anchor', 'click', 'timer'])
  assert.equal(anchor.href, 'blob:stub')
  assert.equal(anchor.download, 'inventario-fixture.csv')
  assert.equal(blob?.type, 'text/csv;charset=utf-8')
  assert.equal(await blob.text(), csv)
  revoke!()
  assert.deepEqual(events, ['url', 'anchor', 'click', 'timer', 'revoke'])
})
