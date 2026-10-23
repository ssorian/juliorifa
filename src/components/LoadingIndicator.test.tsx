import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { LoadingIndicator } from './LoadingIndicator'

test('loading indicator exposes its purpose without visible loading copy', () => {
  const html = renderToStaticMarkup(<LoadingIndicator label="Cargando rifas…" />)
  assert.match(html, /role="status"/)
  assert.match(html, /aria-label="Cargando rifas…"/)
  assert.match(html, /aria-hidden="true"/)
  assert.match(html, /class="loading-indicator"/)
  assert.doesNotMatch(html, />Cargando/)
})

test('inline loading keeps a compact footprint for actions', () => {
  const html = renderToStaticMarkup(<LoadingIndicator label="Guardando…" inline />)
  assert.match(html, /loading-indicator--inline/)
  assert.match(html, /aria-label="Guardando…"/)
})
