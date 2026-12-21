import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { ProofUpload } from './ProofUpload'

test('SSR offers local selection without an implicit submit or object URL', () => {
  const html = renderToStaticMarkup(
    <ProofUpload busy={false} onSend={async () => true} />,
  )
  assert.match(html, /type="file"/)
  assert.match(html, /image\/webp/)
  assert.doesNotMatch(html, /application\/pdf|PDF/)
  assert.doesNotMatch(html, /blob:|Enviar comprobante|<img/)
})

test('mobile: offers a rear-camera capture and a file picker, anchored for the next step link', () => {
  const html = renderToStaticMarkup(
    <ProofUpload busy={false} onSend={async () => true} />,
  )
  assert.match(html, /id="comprobante"/)
  assert.match(html, /capture="environment"/)
  assert.match(html, /aria-label="Tomar foto del comprobante"/)
  assert.match(
    html,
    /aria-label="Subir comprobante \(PNG, JPEG o WebP; máximo 4 MiB\)"/,
  )
  assert.equal(html.match(/type="file"/g)?.length, 2)
  assert.doesNotMatch(html, /no confirma el pago/, 'notice lives once in the next step')
})

test('busy disables selection', () => {
  const html = renderToStaticMarkup(<ProofUpload busy onSend={async () => true} />)
  assert.equal(html.match(/disabled=""/g)?.length, 2)
})
