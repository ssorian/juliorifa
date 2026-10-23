import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { ActionFeedback, Feedback } from './Feedback'

test('admin loading is discreet while errors and empty states remain visible', () => {
  const pending = renderToStaticMarkup(<Feedback pending />)
  assert.match(pending, /aria-label="Cargando datos…"/)
  assert.doesNotMatch(pending, />Cargando|del servidor/)
  assert.match(renderToStaticMarkup(<Feedback error={new Error('UNAUTHORIZED')} />), /role="alert"/)
  assert.match(renderToStaticMarkup(<Feedback empty />), /No hay registros/)
})

test('action feedback preserves notices and errors without empty paragraphs', () => {
  assert.equal(renderToStaticMarkup(<ActionFeedback busy={false} notice="" error="" />), '')
  const busy = renderToStaticMarkup(<ActionFeedback busy notice="" error="Error visible" />)
  assert.match(busy, /aria-label="Guardando…"/)
  assert.doesNotMatch(busy, />Guardando/)
  assert.match(busy, /role="alert">Error visible/)
  assert.match(renderToStaticMarkup(<ActionFeedback busy={false} notice="Cambios guardados" error="" />), />Cambios guardados</)
})
