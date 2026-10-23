import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { renderToStaticMarkup } from 'react-dom/server'
import type { PublicRaffleDTO } from '../types/public'

if (!process.execArgv.includes('--experimental-test-module-mocks')) {
  test('SSR product sections isolated characterization', () => {
    const result = spawnSync(
      process.execPath,
      [
        '--experimental-test-module-mocks',
        '--import',
        'tsx',
        '--test',
        fileURLToPath(import.meta.url),
      ],
      {
        encoding: 'utf8',
        env: { ...process.env, NODE_TEST_CONTEXT: undefined },
      },
    )
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.match(
      result.stdout,
      /SSR product presentation preserves characterized HTML/,
    )
  })
} else {
  let summary: {
    isSuccess: boolean
    isPending?: boolean
    isError?: boolean
    data?: {
      salesOpen: boolean
      available: number
      sold: number
      ticketCount: number
    }
    error?: Error
    refetch?: () => Promise<void>
  } = { isSuccess: false }
  // Presentation-only boundary; the unchanged ProductDetail suite renders real selection.
  mock.module('../hooks/useRaffleAvailability.ts', {
    namedExports: { useRaffleAvailability: () => summary },
  })
  mock.module('./TicketSelection.tsx', {
    namedExports: { TicketSelection: () => null },
  })
  const { ProductDetail } = await import('./ProductDetail')
  const raffle: PublicRaffleDTO = {
    salesOpen: true,
    completed: false,
    canArchive: false,
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Premio fixture',
    description: 'Descripción real',
    status: 'active',
    startNumber: 0,
    ticketCount: 10,
    priceCents: 199,
    features: [{ title: 'Pantalla', description: 'Dato guardado' }],
    images: [
      { key: 'images/fixture', mediaUrl: '/fixture.png', alt: 'Premio' },
    ],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    salesDeadline: '2026-01-02T00:00:00Z',
    drawAt: '2026-01-03T00:00:00Z',
  }
  test('SSR product presentation preserves characterized HTML across read states', () => {
    const original = summary
    const cases = [
      {
        name: 'active',
        read: {
          isSuccess: true,
          data: { salesOpen: true, available: 6, sold: 1, ticketCount: 10 },
        },
      },
      {
        name: 'closed',
        read: {
          isSuccess: true,
          data: { salesOpen: false, available: 6, sold: 1, ticketCount: 10 },
        },
      },
      {
        name: 'sold-out',
        read: {
          isSuccess: true,
          data: { salesOpen: true, available: 0, sold: 10, ticketCount: 10 },
        },
      },
      { name: 'pending', read: { isSuccess: false, isPending: true } },
      {
        name: 'error-stale',
        read: {
          isSuccess: false,
          isError: true,
          data: { salesOpen: false, available: 0, sold: 10, ticketCount: 10 },
          error: new Error('Unavailable'),
          refetch: async () => {},
        },
      },
      {
        name: 'no-image',
        read: {
          isSuccess: true,
          data: { salesOpen: false, available: 0, sold: 1, ticketCount: 10 },
        },
      },
    ]
    try {
      for (const scenario of cases) {
        summary = scenario.read
        const html = renderToStaticMarkup(
          <ProductDetail
            raffle={
              scenario.name === 'no-image' ? { ...raffle, images: [] } : raffle
            }
          />,
        )
        const detail = html.match(
          /<div class="product-detail">[\s\S]*?<\/dl>(?:<p class="detail-bottom-note">[\s\S]*?<\/p>)?<\/div><\/div>/,
        )?.[0]
        assert.ok(detail, scenario.name)
        if (scenario.name === 'pending') {
          assert.match(detail, /aria-label="Consultando disponibilidad…"/)
          assert.doesNotMatch(detail, />Consultando disponibilidad/)
        }
        // Original characterization, with the pending state updated for discreet loading feedback.
        const expected: Record<string, string> = {
          active:
            '986117bd560233d3d991723e329250ff3c2f437cb4b003da19713a1d0eb91ea5',
          closed:
            'b06b4507212ef1b2b6b3b4f42cf15bed4f76a8fc3751dc8db2f8d481265f9c79',
          'sold-out':
            '4c5f2486653545c5f31d7efb42dca3ad068cd491543d17e4f8875ec2b108aa8c',
          pending:
            'b859fcfebcd9f4f8eba9fee3c4831402bd933f04a6af8bf755fb0e274a1b1917',
          'error-stale':
            '3f9fad2b948f846c9de4bc79a7986bd425f375e65de81d3a53633ec9f1ba1db7',
          'no-image':
            'd571ee7b7ff89829c433440a481982dd64b9bba76c53bd29b6032660288aa600',
        }
        assert.equal(
          createHash('sha256').update(detail).digest('hex'),
          expected[scenario.name],
          scenario.name,
        )
      }
    } finally {
      summary = original
    }
  })
}
