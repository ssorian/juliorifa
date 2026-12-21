import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { PublicRaffleDTO } from '../types/public'

if (!process.execArgv.includes('--experimental-test-module-mocks')) {
  test('selection isolated characterization', () => {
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
        timeout: 20000,
        env: { ...process.env, NODE_TEST_CONTEXT: undefined },
      },
    )
    assert.equal(result.status, 0, result.stdout + result.stderr)
    assert.match(result.stdout, /explicit confirmation/)
  })
} else {
  // Controlled hook slots characterize callbacks/composition, not React lifecycle.
  const states: unknown[] = []
  let cursor = 0
  let shown = 0
  let closed = 0
  const dialog = {
    current: { showModal: () => shown++, close: () => closed++ },
  }
  const posts: unknown[] = []
  const invalidations: unknown[] = []
  let persists = 0
  let fail = false
  let recovered = false
  let actor: { id: string } | null = { id: 'owner' }
  let exclusions: unknown
  let request: unknown
  let refreshes = 0
  let cart = makeCart()
  function makeCart() {
    return {
      selected: [0],
      restoring: false,
      message: '',
      setSelected: (value: number[]) => {
        cart.selected = value
      },
      setMessage: (value: string) => {
        cart.message = value
      },
      persist: async () => {
        persists++
        if (recovered) throw Error('APARTADO_RECUPERADO')
        return 'a'.repeat(32)
      },
      clear: () => {
        cart.selected = []
      },
    }
  }
  let summary = { isSuccess: true, data: { salesOpen: true, available: 20 } }
  const inventory = {
    isSuccess: true,
    data: {
      salesOpen: true,
      tickets: [
        { number: 0, state: 'available' },
        { number: 1, state: 'reserved' },
      ],
    },
    refetch: async () => {},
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
      useRef: () => dialog,
    },
  })
  mock.module('../hooks/useCheckoutIntent.ts', {
    namedExports: { useCheckoutIntent: () => cart },
  })
  mock.module('../hooks/useInventoryPage.ts', {
    namedExports: { useInventoryPage: () => inventory },
  })
  mock.module('../hooks/useRaffleAvailability.ts', {
    namedExports: {
      useRaffleAvailability: () => summary,
      useSuggestedTickets: (_id: string, selected: number[]) => {
        exclusions = selected
        return {
          isSuccess: true,
          data: { salesOpen: true, suggestions: [2, 3] },
          refresh: async () => {},
        }
      },
      useRaffleAvailabilityRefresh:
        () => async (read: () => Promise<unknown>) => {
          refreshes++
          return read()
        },
    },
  })
  mock.module('../services/server.ts', {
    namedExports: {
      availableInventory: async (args: unknown) => {
        request = args
        return inventory.data
      },
      suggestedTickets: async (args: unknown) => {
        request = args
        return { salesOpen: true, suggestions: [2, 3], eligible: 2 }
      },
    },
  })
  mock.module('../../auth/services/session.ts', {
    namedExports: { currentUser: async () => actor },
  })
  mock.module('../../purchases/server.ts', {
    namedExports: {
      createReservation: async (args: unknown) => {
        posts.push(args)
        if (fail) throw Error('network')
        return { id: '11111111-1111-4111-8111-111111111111' }
      },
    },
  })
  mock.module('../../purchases/components/PurchaseDetail.tsx', {
    namedExports: {
      PurchaseDetail: ({ userId, id }: { userId: string; id: string }) => (
        <p>
          {userId}:{id}
        </p>
      ),
    },
  })
  mock.module('@tanstack/react-query', {
    namedExports: {
      useQueryClient: () => ({
        invalidateQueries: async (args: unknown) => {
          invalidations.push(args)
        },
      }),
    },
  })
  const stylesheet = new URL('../../purchases/react.css', import.meta.url).href
  const loader = registerHooks({
    load(url, context, next) {
      return url === stylesheet
        ? { format: 'module', source: 'export {}', shortCircuit: true }
        : next(url, context)
    },
  })
  const { TicketSelection } = await import('./TicketSelection')
  loader.deregister()
  const raffle = {
    id: 'raffle',
    title: 'Prize',
    startNumber: 0,
    ticketCount: 200,
    priceCents: 199,
  } as PublicRaffleDTO
  function render() {
    cursor = 0
    return TicketSelection({ raffle })
  }
  function nodes(node: any): any[] {
    return !node || typeof node !== 'object'
      ? []
      : [node, ...React.Children.toArray(node.props?.children).flatMap(nodes)]
  }
  function control(tree: unknown, label: string) {
    const node = nodes(tree).find(
      (n) => n.type === 'button' && n.props.children === label,
    )
    assert.ok(node, label)
    return node.props
  }
  async function click(label: string) {
    control(render(), label).onClick()
    await new Promise((resolve) => setImmediate(resolve))
  }
  function reset() {
    states.length = 0
    posts.length = 0
    invalidations.length = 0
    persists = shown = closed = refreshes = 0
    fail = recovered = false
    actor = { id: 'owner' }
    cart = makeCart()
    summary = { isSuccess: true, data: { salesOpen: true, available: 20 } }
  }
  test('explicit confirmation alone posts; review, guest access and render never reserve', async () => {
    reset()
    const html = renderToStaticMarkup(render())
    assert.match(html, /aria-pressed="true"[^>]*>0000/)
    assert.match(html, /No disponible/)
    assert.deepEqual(exclusions, [0])
    assert.equal(shown, 0)
    assert.equal(persists, 0)
    await click('CONTINUAR')
    assert.equal(shown, 1)
    assert.equal(posts.length, 0)
    await click('CONFIRMAR APARTADO')
    assert.deepEqual(posts, [
      {
        data: {
          raffleId: 'raffle',
          tickets: [0],
          idempotencyKey: 'a'.repeat(32),
        },
      },
    ])
    assert.deepEqual(invalidations, [
      { queryKey: ['public-inventory', 'raffle'] },
      { queryKey: ['own-purchases', 'owner'] },
    ])
    summary.data.salesOpen = false
    const reserved = renderToStaticMarkup(render())
    assert.match(reserved, /Apartado confirmado/)
    assert.match(reserved, /owner:11111111/)
    reset()
    actor = null
    await click('CONTINUAR')
    assert.match(renderToStaticMarkup(render()), /login\?checkout=aaaaaaaa/)
    assert.equal(posts.length, 0)
  })
  test('busy/restoring guards and failed confirmation retain the intent for explicit retry', async () => {
    reset()
    cart.restoring = true
    await click('CONTINUAR')
    await click('CONFIRMAR APARTADO')
    assert.equal(persists, 0)
    cart.restoring = false
    await click('CONTINUAR')
    fail = true
    await click('CONFIRMAR APARTADO')
    assert.equal(closed, 1)
    assert.deepEqual(cart.selected, [0])
    assert.deepEqual(invalidations, [
      { queryKey: ['public-inventory', 'raffle'] },
    ])
    fail = false
    await click('CONFIRMAR APARTADO')
    assert.deepEqual(posts[1], posts[0])
    reset()
    render()
    states[4] = true
    await click('CONTINUAR')
    await click('Apartando…')
    assert.equal(persists, 0)
    reset()
    recovered = true
    await click('CONFIRMAR APARTADO')
    assert.equal(posts.length, 0)
    assert.deepEqual(cart.selected, [0])
  })
  test('quick amounts add that many random tickets in one tap', async () => {
    reset()
    const preset = () =>
      nodes(render()).find(
        (n) => n.props?.['aria-label'] === 'Agregar 10 boletos al azar',
      ).props
    preset().onClick()
    await new Promise((resolve) => setImmediate(resolve))
    assert.deepEqual(request, {
      data: { id: 'raffle', exclude: [0], limit: 10 },
    })
    assert.equal(posts.length, 0)
    cart.selected = Array.from({ length: 995 }, (_, i) => i)
    preset().onClick()
    await new Promise((resolve) => setImmediate(resolve))
    assert.equal(cart.selected.length, 995)
    assert.match(cart.message, /máximo 1,000 en total/)
    cart.selected = [0]
    const html = renderToStaticMarkup(render())
    assert.match(html, /1 BOLETO</)
    assert.match(html, /is-pinned/)
  })
  test('search, exclusions, quantities and selection limits keep existing callbacks', async () => {
    reset()
    let tree = render()
    nodes(tree)
      .find((n) => n.props?.id === 'number')
      .props.onChange({ target: { value: '0' } })
    await nodes(render())
      .find((n) => n.props?.className === 'search-form')
      .props.onSubmit({ preventDefault() {} })
    assert.deepEqual(request, { data: { id: 'raffle', from: 0, limit: 1 } })
    assert.equal(refreshes, 1)
    tree = render()
    nodes(tree)
      .find((n) => n.props?.id === 'quantity')
      .props.onChange({ target: { value: '2' } })
    await nodes(render())
      .find((n) => n.props?.className === 'quantity-form')
      .props.onSubmit({ preventDefault() {} })
    assert.deepEqual(request, {
      data: { id: 'raffle', exclude: [0], limit: 2 },
    })
    assert.deepEqual(cart.selected, [0, 2, 3])
    cart.selected = Array.from({ length: 1000 }, (_, i) => i + 10)
    nodes(render())
      .find((n) => n.type === 'button' && n.props.children === '0002')
      .props.onClick()
    assert.equal(cart.selected.length, 1000)
    assert.match(cart.message, /Máximo 1,000/)
    await nodes(render())
      .find((n) => n.props?.className === 'quantity-form')
      .props.onSubmit({ preventDefault() {} })
    assert.match(cart.message, /máximo 1,000 en total/)
    await click('Limpiar')
    assert.deepEqual(cart.selected, [])
    cart.message = ''
    const empty = renderToStaticMarkup(render())
    assert.doesNotMatch(empty, /Limpiar|is-pinned/)
    assert.match(empty, /Elige al menos un boleto/)
  })
}
