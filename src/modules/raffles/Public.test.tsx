import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { makeCheckout } from './lib/checkout'

if (!process.execArgv.includes('--experimental-test-module-mocks')) {
  test('public isolated characterization', () => {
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
    assert.match(result.stdout, /owner-scoped/)
  })
} else {
  // Explicit effect invocation and controlled slots, not a React lifecycle harness.
  const states: unknown[] = []
  let cursor = 0
  let effects: { run: () => void | (() => void); deps: unknown[] }[] = []
  let pending = false
  let actor: { id: string } | null = { id: 'owner' }
  let lookup: (args: unknown) => Promise<{ id: string } | null> = async () =>
    null
  const calls: unknown[] = []
  const queries: unknown[] = []
  const assignments: string[] = []
  const listeners = new Map<string, () => void>()
  const storage = new Map<string, string>()
  let scrolls = 0
  let retries = 0
  const list = {
    isPending: false,
    isError: false,
    error: null,
    data: Array.from({ length: 24 }, () => ({ id: 'fixture' })),
    refetch: () => retries++,
  }
  const detail = { ...list, data: { id: 'detail' } }
  const location = {
    hash: '',
    search: '',
    assign: (url: string) => assignments.push(url),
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
      useEffect: (run: () => void | (() => void), deps: unknown[]) =>
        effects.push({ run, deps }),
    },
  })
  mock.module('../../lib/auth-client.ts', {
    namedExports: {
      authClient: {
        useSession: () => ({
          isPending: pending,
          data: { user: { id: 'owner' } },
        }),
      },
    },
  })
  mock.module('../auth/services/session.ts', {
    namedExports: { currentUser: async () => actor },
  })
  mock.module('../purchases/server.ts', {
    namedExports: {
      lookupOwnReservationByKey: async (args: unknown) => {
        calls.push(args)
        return lookup(args)
      },
    },
  })
  mock.module('./hooks/usePublicRaffles.ts', {
    namedExports: {
      usePublicRaffles: (offset: number) => {
        queries.push(offset)
        return list
      },
      usePublicRaffle: (id: string | null) => {
        queries.push(id)
        return detail
      },
    },
  })
  mock.module('./components/Catalog.tsx', {
    namedExports: {
      Catalog: () => <p>Catalog fixture</p>,
      PublicRules: () => <p>Rules fixture</p>,
    },
  })
  mock.module('./components/ProductDetail.tsx', {
    namedExports: { ProductDetail: () => <p>Detail fixture</p> },
  })
  mock.module('../settings/PublicBusinessContact.tsx', {
    namedExports: { PublicBusinessContact: () => <p>Contact fixture</p> },
  })
  mock.module('../../integrations/better-auth/header-user.tsx', {
    defaultExport: () => <p>Auth fixture</p>,
  })
  const styles = ['design.css', 'react.css', 'product.css'].map(
    (name) => new URL(name, import.meta.url).href,
  )
  const loader = registerHooks({
    load(url, context, next) {
      return styles.includes(url)
        ? { format: 'module', source: 'export {}', shortCircuit: true }
        : next(url, context)
    },
  })
  const { Public } = await import('./Public')
  loader.deregister()
  function render() {
    cursor = 0
    effects = []
    return Public()
  }
  function nodes(node: any): any[] {
    return !node || typeof node !== 'object'
      ? []
      : [node, ...React.Children.toArray(node.props?.children).flatMap(nodes)]
  }
  function button(label: string) {
    return nodes(render()).find(
      (node) => node.type === 'button' && node.props.children === label,
    ).props
  }
  function reset() {
    states.length = calls.length = queries.length = assignments.length = 0
    storage.clear()
    listeners.clear()
    scrolls = retries = 0
    pending = false
    actor = { id: 'owner' }
    lookup = async () => null
    location.hash = location.search = ''
    list.isError = list.isPending = false
    Object.assign(globalThis, {
      location,
      window: {
        location,
        scrollTo: () => scrolls++,
        addEventListener: (name: string, fn: () => void) =>
          listeners.set(name, fn),
        removeEventListener: (name: string, fn: () => void) => {
          assert.equal(listeners.get(name), fn)
          listeners.delete(name)
        },
      },
      localStorage: { getItem: (key: string) => storage.get(key) ?? null },
    })
  }
  const flush = () => new Promise((resolve) => setImmediate(resolve))
  test('render composition, pagination and retry preserve query routing without browser reads', () => {
    reset()
    Reflect.deleteProperty(globalThis, 'window')
    Reflect.deleteProperty(globalThis, 'location')
    Reflect.deleteProperty(globalThis, 'localStorage')
    assert.match(
      renderToStaticMarkup(render()),
      /Consultando selección guardada/,
    )
    assert.deepEqual(queries, [0, null])
    assert.deepEqual(
      effects.map((effect) => effect.deps),
      [[], [null, false, 'owner']],
    )
    assert.equal(calls.length, 0)
    states[0] = false
    const html = renderToStaticMarkup(render())
    for (const pattern of [
      /class="nova-public"/,
      /href="#content"/,
      /Catalog fixture/,
      /Contact fixture/,
      /Auth fixture/,
      /Anterior/,
      /Más rifas/,
    ])
      assert.match(html, pattern)
    assert.equal(button('Anterior').disabled, true)
    button('Más rifas').onClick()
    assert.equal(states[3], 24)
    button('Anterior').onClick()
    assert.equal(states[3], 0)
    list.isPending = true
    assert.match(renderToStaticMarkup(render()), /Cargando rifas/)
    list.isError = true
    button('Reintentar').onClick()
    assert.equal(retries, 1)
    states[2] = 'detail'
    detail.isError = true
    const selected = renderToStaticMarkup(render())
    assert.match(selected, /Detail fixture/)
    assert.match(selected, /Rules fixture/)
    assert.match(selected, /Volver al catálogo/)
    assert.doesNotMatch(selected, /Catalog fixture/)
  })
  test('hash navigation, checkout zero and optional storage keep cleanup and scroll', () => {
    reset()
    const id = '11111111-1111-4111-8111-111111111111'
    const token = 'a'.repeat(32)
    location.hash = `#rifa/${id}`
    location.search = `?checkout=${token}`
    storage.set(
      `nova.checkout.${token}`,
      JSON.stringify(makeCheckout(id, [0], Date.now(), token)),
    )
    render()
    const cleanup = effects[0].run()
    assert.equal(states[2], id)
    assert.equal(location.hash, `rifa/${id}`)
    assert.equal(scrolls, 1)
    location.hash = '#productos'
    listeners.get('hashchange')!()
    assert.equal(states[2], null)
    if (cleanup) cleanup()
    assert.equal(listeners.size, 0)
    Object.assign(globalThis, {
      localStorage: {
        getItem() {
          throw Error('denied')
        },
      },
    })
    render()
    const optionalCleanup = effects[0].run()
    assert.equal(listeners.size, 1)
    if (optionalCleanup) optionalCleanup()
  })
  test('owner-scoped recovery redirects only live results, gates pending/guest and retains errors', async () => {
    reset()
    const token = 'a'.repeat(32)
    location.search = `?checkout=${token}`
    storage.set(
      `nova.checkout.${token}`,
      JSON.stringify(makeCheckout('r1', [0], Date.now(), token)),
    )
    lookup = async () => ({ id: 'original' })
    render()
    effects[1].run()
    await flush()
    assert.deepEqual(calls, [{ data: { idempotencyKey: token } }])
    assert.deepEqual(assignments, ['/mis-compras?id=original'])
    assignments.length = 0
    render()
    const cleanup = effects[1].run()
    if (cleanup) cleanup()
    await flush()
    assert.deepEqual(assignments, [])
    pending = true
    calls.length = 0
    render()
    assert.equal(effects[1].run(), undefined)
    await flush()
    assert.deepEqual(calls, [])
    pending = false
    actor = null
    render()
    effects[1].run()
    await flush()
    assert.deepEqual(calls, [])
    assert.equal(states[0], false)
    actor = { id: 'owner' }
    lookup = async () => {
      throw Error('unknown')
    }
    render()
    effects[1].run()
    await flush()
    assert.equal(states[0], true)
    assert.equal(states[1], true)
    assert.match(renderToStaticMarkup(render()), /Recarga para reintentar/)
    location.search = ''
    states[2] = 'r1'
    storage.set('nova.cart.r1', token)
    lookup = async () => null
    render()
    effects[1].run()
    await flush()
    assert.equal(states[0], false)
    assert.deepEqual(calls.at(-1), { data: { idempotencyKey: token } })
  })
}
