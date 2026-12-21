import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'
import { Catalog, PublicRules } from './Catalog'
import type { PublicRaffleDTO } from '../types/public'

test('public FAQ directs customers to their current reservation status without promising notifications', () => {
  const html = renderToStaticMarkup(<PublicRules />)
  assert.match(html, /id="como-funciona"/)
  assert.match(html, /id="faq"/)
  assert.match(html, /¿Recibiré una notificación inmediata\?/)
  assert.doesNotMatch(html, /Las notificaciones se encolan para su entrega/)
  assert.match(
    html,
    /Consulta Mis apartados para conocer el estado actualizado\. No se envían notificaciones automáticas ni se garantiza una notificación inmediata\./,
  )
  // Mis apartados is existing plain text, not a new navigation behavior.
  assert.doesNotMatch(html, /<a\b/)
  const catalog = renderToStaticMarkup(<Catalog raffles={[]} />)
  assert.match(catalog, /id="productos"/)
  assert.match(catalog, /href="#productos"/)
  assert.ok(catalog.includes(html))
})

test('public catalog SSR uses server cents and zero-based safe DTO without fake inventory or PII', () => {
  const r: PublicRaffleDTO = {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Rifa fixture',
    description: 'Descripción fixture',
    status: 'active',
    salesOpen: true,
    completed: false,
    canArchive: false,
    startNumber: 0,
    ticketCount: 10,
    priceCents: 199,
    features: [],
    images: [],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    salesDeadline: '2026-01-02T00:00:00Z',
    drawAt: '2026-01-03T00:00:00Z',
  }
  const html = renderToStaticMarkup(<Catalog raffles={[r]} />)
  assert.match(html, /1[.,]99/)
  assert.match(html, /Rifa fixture/)
  assert.match(html, /2 ene 2026, 18:00/)
  assert.doesNotMatch(html, /2026-01-03T/)
  assert.match(html, /Consulta disponibilidad actual/)
  assert.match(html, /01 \/ RIFAS DISPONIBLES/)
  assert.match(
    html,
    /href="#rifa\/11111111-1111-4111-8111-111111111111">COMPRAR BOLETOS/,
  )
  assert.match(html, /href="#productos">QUIERO MIS BOLETOS/)
  assert.match(
    html,
    /Elige el celular que va contigo\. Cada boleto es una oportunidad\./,
  )
  assert.match(
    html,
    /aria-hidden="true"[^>]*><span class="big-number">00<span>7/,
  )
  assert.doesNotMatch(html, /% vendidos|boletos disponibles|class="progress"/)
  assert.doesNotMatch(html, /DEMO|SIMULAR|userId|feeBps|proofKey|ganador@/)
  const empty = renderToStaticMarkup(<Catalog raffles={[]} />)
  assert.match(empty, /No hay rifas públicas disponibles/)
  assert.doesNotMatch(empty, /Rifa fixture/)
  assert.match(empty, /href="#productos">QUIERO MIS BOLETOS/)

  const three = renderToStaticMarkup(
    <Catalog
      raffles={[0, 1, 2].map((index) => ({
        ...r,
        id: `fixture-${index}`,
        status: index === 2 ? 'closed' : 'active',
        salesOpen: index !== 2,
        completed: index === 2,
        images: [
          {
            key: `images/fixture-${index}`,
            mediaUrl: `/fixture-${index}.png`,
            alt: r.title,
          },
        ],
      }))}
    />,
  )
  assert.equal((three.match(/class="product-card"/g) || []).length, 3)
  assert.equal((three.match(/COMPRAR BOLETOS/g) || []).length, 2)
  assert.match(three, /Terminada/)
  assert.match(three, /Ver rifa/)
  assert.match(three, /href="#rifa\/fixture-2"/)
  assert.doesNotMatch(three, /% vendidos|class="progress"/)
})

test('hero features the first raffle on sale and never links to a closed one', () => {
  const base = {
    description: '',
    startNumber: 0,
    ticketCount: 10,
    priceCents: 2500,
    canArchive: false,
    features: [],
    images: [{ key: 'images/x', mediaUrl: '/x.webp', alt: '' }],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    salesDeadline: '2026-01-02T00:00:00Z',
    drawAt: '2026-01-03T00:00:00Z',
  }
  const closed: PublicRaffleDTO = {
    ...base, id: 'closed', title: 'Cerrada', status: 'closed', salesOpen: false, completed: true,
  }
  const open: PublicRaffleDTO = {
    ...base, id: 'open', title: 'Abierta', status: 'active', salesOpen: true, completed: false,
  }
  const hero = (raffles: PublicRaffleDTO[]) =>
    renderToStaticMarkup(<Catalog raffles={raffles} />).match(
      /<section class="hero".*?<\/section>/s,
    )![0]
  const featured = hero([closed, open])
  assert.match(featured, /<h1><span>UN BOLETO\.<\/span> <span>UN NUEVO<\/span> <em>NIVEL\./)
  assert.match(featured, /Abierta/)
  assert.match(featured, /25\.00/)
  assert.match(featured, /<dt>Sorteo<\/dt><dd>2 ene 2026, 18:00/)
  assert.match(featured, /href="#rifa\/open"/)
  assert.match(featured, /src="\/x\.webp"/)
  assert.doesNotMatch(featured, /Cerrada/)
  for (const raffles of [[], [closed]]) {
    const plain = hero(raffles)
    assert.doesNotMatch(plain, /#rifa\/|<img|\$/)
    assert.match(plain, /href="#productos"/)
  }
})
