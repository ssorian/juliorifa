import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as React from 'react'

if (!process.execArgv.includes('--experimental-test-module-mocks')) {
  test('raffle table isolated characterization', () => {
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
    assert.match(result.stdout, /RAFFLE_TABLE_OK/)
  })
} else {
  // Hook slots and element expansion characterize wiring, not React lifecycle.
  const states: any[] = []
  let cursor = 0
  const requests: unknown[] = [],
    keys: unknown[] = [],
    actions: unknown[] = []
  const query = {
    data: undefined as any[] | undefined,
    isPending: true,
    error: null,
  }
  const metrics = { data: undefined, error: null }
  const action = {
    busy: false,
    run: (fn: () => unknown, message: string) => {
      actions.push(message)
      return fn()
    },
  }
  mock.module('react', {
    namedExports: {
      ...React,
      useState: (initial: unknown) => {
        const i = cursor++
        if (!(i in states)) states[i] = initial
        return [
          states[i],
          (value: unknown) => {
            states[i] = value
          },
        ]
      },
    },
  })
  mock.module('../hooks/useAdmin.tsx', {
    namedExports: {
      useAdminQuery: (kind: string, key: string, fetcher: () => unknown) => {
        keys.push([kind, key])
        fetcher()
        return kind === 'raffles' ? query : metrics
      },
      useAdminAction: () => action,
    },
  })
  mock.module('../services/backend.ts', {
    namedExports: {
      adminFinancialMetrics: (args: unknown) =>
        requests.push(['finance', args]),
    },
  })
  mock.module('../../raffles/services/server.ts', {
    namedExports: {
      adminRaffles: (args: unknown) => requests.push(['raffles', args]),
      adminDraw: () => actions.push('read draw'),
      executeDraw: () => actions.push('draw'),
      archiveRaffle: (args: unknown) => actions.push(args),
    },
  })
  for (const name of [
    'RaffleEditor',
    'InventoryDialog',
    'AdminImage',
    'AdminIcon',
  ])
    mock.module(`./${name}.tsx`, { namedExports: { [name]: () => null } })
  const { RafflesTable } = await import('./RafflesTable')
  const { RaffleEditor } = await import('./RaffleEditor')
  const { InventoryDialog } = await import('./InventoryDialog')
  const { Pager, Feedback } = await import('./Feedback')
  function nodes(node: any): any[] {
    if (!node || typeof node !== 'object') return []
    if (node.type?.name === 'RaffleTableView')
      return nodes(node.type(node.props))
    return [
      node,
      ...React.Children.toArray(node.props?.children).flatMap(nodes),
    ]
  }
  function render() {
    cursor = 0
    return nodes(RafflesTable())
  }
  function get(type: unknown) {
    const node = render().find((n) => n.type === type)
    assert.ok(node)
    return node
  }
  function button(label: string) {
    const node = render().find(
      (n) =>
        n.type === 'button' &&
        (n.props['aria-label'] === label ||
          React.Children.toArray(n.props.children).includes(label)),
    )
    assert.ok(node)
    return node
  }
  function contract(page: number, search: string, status: string) {
    assert.deepEqual(keys.slice(-2), [
      ['raffles', JSON.stringify([page, search, status])],
      ['finance', ''],
    ])
    assert.deepEqual(requests.slice(-2), [
      ['raffles', { data: { offset: page * 20, limit: 20, search, status } }],
      ['finance', { data: {} }],
    ])
  }
  test('query, resets, selection and archive branches remain explicit', () => {
    render()
    contract(0, '', 'all')
    assert.deepEqual(actions, [])
    assert.equal(get(Feedback).props.pending, true)
    assert.equal(get(Pager).props.hasNext, false)
    get(Pager).props.setPage(3)
    render()
    contract(3, '', 'all')
    get('input').props.onChange({ target: { value: 'rifa' } })
    render()
    contract(0, 'rifa', 'all')
    get(Pager).props.setPage(2)
    get('select').props.onChange({ target: { value: 'closed' } })
    render()
    contract(0, 'rifa', 'closed')
    assert.deepEqual(
      React.Children.toArray(get('select').props.children).map(
        (n: any) => n.props.value,
      ),
      [
        'all',
        'draft',
        'active',
        'scheduled',
        'paused',
        'closed',
        'drawn',
        'archived',
      ],
    )
    query.data = []
    query.isPending = false
    assert.equal(get(Feedback).props.empty, true)
    const raffle = {
      id: 'one',
      title: 'Fixture',
      images: [],
      features: [],
      status: 'closed',
      completed: true,
      canArchive: false,
      archiveWithoutDraw: true,
      drawAt: '2026-01-01T00:00:00Z',
      ticketCount: 100,
      priceCents: 100,
    }
    query.data = [raffle]
    assert.ok(render().some((n) => n.props.children === 'Terminada'))
    assert.equal(button('Retirar del catálogo sin sorteo').props.disabled, true)
    assert.deepEqual(actions, [])
    button('Editar Fixture').props.onClick()
    assert.equal(get(RaffleEditor).props.raffle, raffle)
    get(RaffleEditor).props.onClose()
    assert.equal(states[3], undefined)
    button('Boletos').props.onClick()
    assert.equal(get(InventoryDialog).props.raffle, raffle)
    get(InventoryDialog).props.onClose()
    assert.equal(states[4], null)
    button('Realizar sorteo').props.onClick()
    assert.equal(states[5], raffle)
    assert.deepEqual(actions, [])
    const draw = render().find((n) => n.type?.name === 'DrawDialog')
    draw.props.onClose()
    assert.equal(states[5], null)
    raffle.status = 'drawn'
    button('Ver ganador').props.onClick()
    assert.equal(states[5], raffle)
    assert.equal(
      render().some(
        (n) =>
          n.type === 'button' &&
          React.Children.toArray(n.props.children).includes('Realizar sorteo'),
      ),
      false,
    )
    render().find((n) => n.type?.name === 'DrawDialog').props.onClose()
    assert.deepEqual(actions, [])
    raffle.canArchive = true
    raffle.archiveWithoutDraw = false
    const confirmations: string[] = []
    Object.assign(globalThis, {
      window: {
        confirm: (message: string) => {
          confirmations.push(message)
          return false
        },
      },
    })
    button('Retirar del catálogo').props.onClick()
    assert.deepEqual(actions, [])
    Object.assign(globalThis, {
      window: {
        confirm: (message: string) => {
          confirmations.push(message)
          return true
        },
      },
    })
    button('Retirar del catálogo').props.onClick()
    assert.deepEqual(actions, [
      'Rifa retirada del catálogo. Historial conservado.',
      { data: { id: 'one' } },
    ])
    assert.match(
      confirmations[0],
      /Se conservarán compras, historial y resultado/,
    )
    actions.length = 0
    raffle.archiveWithoutDraw = true
    button('Retirar del catálogo sin sorteo').props.onClick()
    assert.match(confirmations.at(-1)!, /No se generará ganador/)
    action.busy = true
    assert.equal(button('Retirar del catálogo sin sorteo').props.disabled, true)
    query.data = Array.from({ length: 20 }, (_, i) => ({
      ...raffle,
      id: String(i),
    }))
    assert.equal(get(Pager).props.hasNext, true)
    query.data = query.data.slice(0, 19)
    assert.equal(get(Pager).props.hasNext, false)
    console.log('RAFFLE_TABLE_OK')
  })
}
