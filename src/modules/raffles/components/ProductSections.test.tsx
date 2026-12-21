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
          /<div class="product-detail">[\s\S]*(?=<\/div><\/section>$)/,
        )?.[0]
        assert.ok(detail, scenario.name)
        if (scenario.name === 'pending') {
          assert.match(detail, /aria-label="Consultando disponibilidad…"/)
          assert.doesNotMatch(detail, />Consultando disponibilidad/)
        }
        // Characterization of the current prize summary, availability and details markup.
        const expected: Record<string, string> = {
          active:
            'b01fc84cf07d8d7778be7a6a87ea5b121c186c9edd92ec7fcfb314c06550d4dc',
          closed:
            '96235bcbc1070a266ebf380ff0cedc4a5d95096a3e49cd9fef80fb6aced55733',
          'sold-out':
            'a1be31bf95089207875f63107be7a2d5bc74835e8759e39aa638cb7c6760f4c1',
          pending:
            '64ed53e3110ae7c8d9308eff047a67cbe5bc54ead7c2fb4db7abfc0fe1ecd374',
          'error-stale':
            '92aa9352714297d2d0b90ff4cb2c6845d5fe6f9dd000b2ca34a70f1b93707b99',
          'no-image':
            '464d83215a4cc86670ca80a3cac74f43a2df05276e9cfbd4f567a788c8cb6bc6',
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
