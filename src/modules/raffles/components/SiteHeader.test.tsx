import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteHeader } from './SiteHeader'

test('site header starts with a closed, labelled menu that controls the navigation', () => {
  const html = renderToStaticMarkup(
    <SiteHeader>
      <a href="/login">Ingresar</a>
    </SiteHeader>,
  )
  assert.match(html, /<button[^>]*aria-expanded="false"[^>]*>/)
  assert.match(html, /<button[^>]*aria-controls="site-nav"[^>]*>/)
  assert.match(html, /<button[^>]*>.*Menú<\/button>/)
  assert.match(html, /<nav id="site-nav"/)
  for (const href of ['#productos', '#como-funciona', '#faq', '/login'])
    assert.ok(html.includes(`<a href="${href}"`), href)
})
