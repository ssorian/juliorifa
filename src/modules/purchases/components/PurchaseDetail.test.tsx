import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

if (!process.execArgv.includes('--experimental-test-module-mocks')) {
  test('purchase detail isolated characterization', () => {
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
    assert.match(result.stdout, /callbacks preserve transport/)
  })
} else {
  // Isolate hooks/transport, not the controller or its presentation helpers.
  const states: unknown[] = []
  let cursor = 0
  let effects: Array<() => unknown> = []
  const reads: unknown[][] = []
  const invalidations: unknown[] = []
  let refreshFails = false
  let refetches = 0
  let cancelStatus = 'cancelled'
  let copied = true
  const purchase = {
    id: 'order',
    raffleId: 'raffle',
    raffleTitle: 'Private prize',
    tickets: [0],
    status: 'awaiting_proof',
    expiresAt: '2099-01-01T00:00:00Z',
    totalCents: 12345,
    paymentMethods: null,
    paymentInstructions: { account: 'snapshot-account' },
  }
  let query: any = {
    data: purchase,
    isPending: false,
    isError: false,
    refetch: async () => {
      refetches++
    },
  }
  mock.module('react', {
    namedExports: {
      ...React,
      useState: (initial: unknown) => {
        const index = cursor++
        if (!(index in states)) states[index] = initial
        return [
          states[index],
          (value: unknown) => {
            states[index] = value
          },
        ]
      },
      useEffect: (effect: () => unknown) => {
        effects.push(effect)
      },
    },
  })
  mock.module('../hooks/useOwnPurchases.ts', {
    namedExports: {
      useOwnPurchase: (...args: unknown[]) => {
        reads.push(args)
        return query
      },
      useOwnAudit: (...args: unknown[]) => {
        reads.push(args)
        return { isPending: false, data: [] }
      },
    },
  })
  mock.module('@tanstack/react-query', {
    namedExports: {
      useQueryClient: () => ({
        invalidateQueries: async (options: unknown) => {
          invalidations.push(options)
          if (refreshFails) throw Error('refresh')
        },
      }),
    },
  })
  mock.module('../server.ts', {
    namedExports: {
      cancelReservation: async (args: unknown) => {
        assert.deepEqual(args, { data: { id: 'order' } })
        return { status: cancelStatus }
      },
    },
  })
  mock.module('../lib/clipboard.ts', {
    namedExports: {
      copyText: async (value: string) => {
        assert.equal(value, 'order')
        return copied
      },
    },
  })
  const drawReads: string[] = []
  let drawData: { winnerTicket: number; drawnAt: string } | null = null
  mock.module('../../raffles/hooks/usePublicRaffles.ts', {
    namedExports: {
      usePublicDraw: (raffleId: string) => {
        drawReads.push(raffleId)
        return { data: drawData }
      },
    },
  })
  const { PurchaseDetail } = await import('./PurchaseDetail')
  function render() {
    cursor = 0
    effects = []
    return PurchaseDetail({ userId: 'owner', id: 'order' })
  }
  function nodes(node: any): any[] {
    if (!node || typeof node !== 'object') return []
    return [
      node,
      ...React.Children.toArray(node.props?.children).flatMap(nodes),
    ]
  }
  function button(tree: unknown, label: string) {
    return nodes(tree).find(
      (node) => node.type === 'button' && node.props.children === label,
    )!.props
  }
  function reset() {
    states.length = 0
    invalidations.length = 0
    reads.length = 0
    refreshFails = false
    query = { ...query, data: purchase, isPending: false, isError: false }
  }
  test('loading/error hide stale private data and query ownership stays partitioned', () => {
    reset()
    query.isPending = true
    assert.match(renderToStaticMarkup(render()), /Cargando apartado/)
    assert.deepEqual(reads, [
      ['owner', 'order', true],
      ['owner', 'order', true],
    ])
    query.isPending = false
    query.isError = true
    query.error = Error('UNAUTHORIZED')
    const html = renderToStaticMarkup(render())
    assert.match(html, /Reintentar/)
    assert.doesNotMatch(html, /Private prize|snapshot-account/)
    query.data = undefined
    reads.length = 0
    render()
    assert.deepEqual(reads[1], ['owner', 'order', false])
  })
  test('Winner keeps its query in the rendered child and recognizes paid ticket zero only', () => {
    reset()
    drawReads.length = 0
    query.isPending = true
    renderToStaticMarkup(render())
    query.isPending = false
    query.isError = true
    query.error = Error('UNAUTHORIZED')
    renderToStaticMarkup(render())
    assert.deepEqual(drawReads, [])
    query.isError = false
    // Evaluate the actual Winner child without mounting unrelated children.
    // This checks composition/query placement, not React lifecycle behavior.
    function winner() {
      const child = nodes(render()).find(
        (node) =>
          typeof node.type === 'function' && node.type.name === 'Winner',
      )!
      assert.ok(child)
      return child.type(child.props)
    }
    drawData = { winnerTicket: 0, drawnAt: '2026-01-01T00:00:00Z' }
    assert.equal(winner(), null)
    query.data = { ...purchase, status: 'paid', tickets: [1] }
    assert.equal(winner(), null)
    query.data = { ...purchase, status: 'paid' }
    assert.match(renderToStaticMarkup(winner()), /boleto ganador 0/)
    drawData = null
    assert.equal(winner(), null)
    assert.deepEqual(drawReads, ['raffle', 'raffle', 'raffle', 'raffle'])
  })
  test('clock starts after render, cleans interval and only refetches expired awaiting proof', () => {
    reset()
    render()
    assert.equal(states[0], null)
    const interval = mock.method(
      globalThis,
      'setInterval',
      () => 123 as unknown as ReturnType<typeof setInterval>,
    )
    const clear = mock.method(globalThis, 'clearInterval', () => {})
    try {
      const cleanup = effects[0]() as () => void
      assert.equal(typeof states[0], 'number')
      assert.equal(interval.mock.calls[0].arguments[1], 1000)
      cleanup()
      assert.deepEqual(clear.mock.calls[0].arguments, [123])
    } finally {
      interval.mock.restore()
      clear.mock.restore()
    }
    states[0] = Date.parse('2100-01-01')
    render()
    const before = refetches
    effects[1]()
    assert.equal(refetches, before + 1)
    query.data = { ...purchase, status: 'reviewing' }
    render()
    effects[1]()
    assert.equal(refetches, before + 1)
  })
  test('callbacks preserve transport, validation, busy reset, refresh and messages', async () => {
    reset()
    states[0] = Date.now()
    let tree = render()
    const upload = nodes(tree).find(
      (node) => typeof node.props?.onSend === 'function',
    )!.props.onSend
    let posts = 0
    const fetchMock = mock.method(
      globalThis,
      'fetch',
      async (url: unknown, options: any) => {
        posts++
        assert.equal(url, '/api/uploads/proofs/order')
        assert.equal(options.credentials, 'same-origin')
        assert.equal(options.method, 'POST')
        assert.equal(options.headers['Content-Type'], 'application/pdf')
        return new Response('{}', { status: 200 })
      },
    )
    try {
      assert.equal(
        await upload(new File(['bad'], 'bad.txt', { type: 'text/plain' })),
        false,
      )
      assert.equal(posts, 0)
      assert.equal(
        await upload(
          new File(['pdf'], 'proof.pdf', { type: 'application/pdf' }),
        ),
        true,
      )
      assert.equal(posts, 1)
      assert.equal(states[1], false)
      assert.match(String(states[2]), /revisión manual/)
      assert.deepEqual(invalidations, [
        { queryKey: ['own-purchases', 'owner', 'detail', 'order'] },
        { queryKey: ['own-purchases', 'owner', 'audit', 'order'] },
        { queryKey: ['own-purchases', 'owner', 'list'] },
      ])
      fetchMock.mock.mockImplementation(
        async () => new Response('{"error":"UNAUTHORIZED"}', { status: 403 }),
      )
      assert.equal(
        await upload(
          new File(['pdf'], 'proof.pdf', { type: 'application/pdf' }),
        ),
        false,
      )
      assert.notEqual(
        states[2],
        'Comprobante recibido. Consulta el estado actualizado; el pago requiere revisión manual.',
      )
      fetchMock.mock.mockImplementation(
        async () => new Response('{}', { status: 429 }),
      )
      assert.equal(
        await upload(
          new File(['pdf'], 'proof.pdf', { type: 'application/pdf' }),
        ),
        false,
      )
      assert.match(String(states[2]), /Demasiados intentos/)
      fetchMock.mock.mockImplementation(async () => {
        throw Error('network')
      })
      assert.equal(
        await upload(
          new File(['pdf'], 'proof.pdf', { type: 'application/pdf' }),
        ),
        false,
      )
      assert.match(String(states[2]), /Actualiza antes/)
      refreshFails = true
      await upload(new File(['pdf'], 'proof.pdf', { type: 'application/pdf' }))
      assert.equal(states[1], false)
      assert.match(String(states[2]), /Consulta el apartado/)
      refreshFails = false
      tree = render()
      button(tree, 'Copiar referencia').onClick()
      await new Promise((resolve) => setImmediate(resolve))
      assert.equal(states[2], 'Referencia: copiado.')
      copied = false
      button(tree, 'Copiar referencia').onClick()
      await new Promise((resolve) => setImmediate(resolve))
      assert.match(String(states[2]), /manualmente/)
      Object.defineProperty(globalThis, 'window', {
        configurable: true,
        value: { confirm: () => false },
      })
      const before = invalidations.length
      button(tree, 'Cancelar apartado').onClick()
      assert.equal(invalidations.length, before)
      window.confirm = () => true
      cancelStatus = 'expired'
      button(tree, 'Cancelar apartado').onClick()
      await new Promise((resolve) => setImmediate(resolve))
      assert.equal(states[2], 'El plazo venció y los boletos se liberaron.')
      assert.equal(states[1], false)
    } finally {
      fetchMock.mock.restore()
      Reflect.deleteProperty(globalThis, 'window')
    }
  })
}
