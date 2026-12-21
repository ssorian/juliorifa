import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as React from 'react'

if (!process.execArgv.includes('--experimental-test-module-mocks')) {
  test('purchase table isolated characterization', () => {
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
    assert.match(result.stdout, /PURCHASE_TABLE_CONTRACT_OK/)
  })
} else {
  // Hook slots characterize props/callbacks, not browser lifecycle or authorization.
  const states: unknown[] = []
  let cursor = 0
  const writes: unknown[] = []
  const requests: unknown[] = []
  const keys: unknown[] = []
  const query = {
    data: undefined as unknown[] | undefined,
    isPending: true,
    error: null as Error | null,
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
            writes.push([index, value])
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
        return query
      },
    },
  })
  mock.module('../../purchases/server.ts', {
    namedExports: {
      adminPurchases: (args: unknown) => {
        requests.push(args)
      },
    },
  })
  for (const name of [
    'RaffleFilter',
    'PurchaseRows',
    'PurchaseDialog',
    'AdminIcon',
  ]) {
    mock.module(`./${name}.tsx`, { namedExports: { [name]: () => null } })
  }
  const { OrdersTable } = await import('./Purchases')
  const { PurchaseDialog } = await import('./PurchaseDialog')
  const { PurchaseRows } = await import('./PurchaseRows')
  const { RaffleFilter } = await import('./RaffleFilter')
  const { Feedback, Pager } = await import('./Feedback')
  function nodes(node: any): any[] {
    if (!node || typeof node !== 'object') return []
    // Expand only the newly extracted presentation boundary, leaving children intact.
    if (
      typeof node.type === 'function' &&
      node.type.name === 'PurchaseTableView'
    )
      return nodes(node.type(node.props))
    return [
      node,
      ...React.Children.toArray(node.props?.children).flatMap(nodes),
    ]
  }
  function render() {
    cursor = 0
    return nodes(OrdersTable())
  }
  function get(type: unknown) {
    const node = render().find((item) => item.type === type)
    assert.ok(node)
    return node
  }
  function contract(
    page: number,
    search: string,
    status: string,
    raffleId: string,
    sort = 'newest',
  ) {
    assert.deepEqual(keys.at(-1), [
      'purchases',
      JSON.stringify([page, search, status, raffleId, sort]),
    ])
    assert.deepEqual(requests.at(-1), {
      data: {
        offset: page * 8,
        limit: 8,
        search,
        status,
        raffleId: raffleId || undefined,
        sort,
      },
    })
  }
  test('preserves query shape, filter resets, feedback, paging and selected dialog key', () => {
    render()
    contract(0, '', 'all', '')
    assert.deepEqual(writes, [])
    assert.deepEqual(get(Feedback).props, {
      pending: true,
      error: null,
      empty: false,
    })
    assert.equal(
      render().some((node) => node.type === PurchaseRows),
      false,
    )
    assert.equal(get(Pager).props.hasNext, false)
    const input = get('input').props
    assert.equal(input['aria-label'], 'Buscar compra')
    assert.equal(input.placeholder, 'Nombre, correo o folio')
    assert.deepEqual(
      React.Children.toArray(get('select').props.children).map(
        (child: any) => child.props.value,
      ),
      [
        'all',
        'awaiting_proof',
        'reviewing',
        'paid',
        'rejected',
        'expired',
        'cancelled',
      ],
    )
    get(Pager).props.setPage(3)
    render()
    contract(3, '', 'all', '')
    writes.length = 0
    input.onChange({ target: { value: 'folio' } })
    assert.deepEqual(writes, [
      [1, 'folio'],
      [0, 0],
    ])
    render()
    contract(0, 'folio', 'all', '')
    get(Pager).props.setPage(2)
    writes.length = 0
    get('select').props.onChange({ target: { value: 'reviewing' } })
    assert.deepEqual(writes, [
      [2, 'reviewing'],
      [0, 0],
    ])
    render()
    contract(0, 'folio', 'reviewing', '')
    get(Pager).props.setPage(2)
    writes.length = 0
    get(RaffleFilter).props.onChange('raffle-fixture')
    assert.deepEqual(writes, [
      [3, 'raffle-fixture'],
      [0, 0],
    ])
    render()
    contract(0, 'folio', 'reviewing', 'raffle-fixture')
    assert.equal(get(RaffleFilter).props.value, 'raffle-fixture')
    get(RaffleFilter).props.onChange('')
    render()
    contract(0, 'folio', 'reviewing', '')
    get(Pager).props.setPage(2)
    const sortControl = render().find((node) => node.props['aria-label'] === 'Orden de compras')
    assert.ok(sortControl)
    assert.equal(sortControl.props.value, 'newest')
    assert.deepEqual(React.Children.toArray(sortControl.props.children).map((child: any) => child.props.value), ['newest', 'review_oldest'])
    sortControl.props.onChange({ target: { value: 'review_oldest' } })
    render()
    contract(0, 'folio', 'reviewing', '', 'review_oldest')
    query.isPending = false
    query.data = []
    assert.equal(get(Feedback).props.empty, true)
    assert.equal(get(PurchaseRows).props.orders, query.data)
    query.data = Array.from({ length: 8 }, (_, id) => ({ id: String(id) }))
    assert.equal(get(Pager).props.hasNext, true)
    query.error = new Error('fixture')
    assert.equal(get(Feedback).props.error, query.error)
    assert.equal(get(PurchaseRows).props.orders, query.data)
    query.data = query.data.slice(0, 7)
    assert.equal(get(Pager).props.hasNext, false)
    assert.equal(
      render().some((node) => node.type === PurchaseDialog),
      false,
    )
    get(PurchaseRows).props.onSelect('purchase-one')
    assert.equal(get(PurchaseDialog).props.id, 'purchase-one')
    assert.match(get(PurchaseDialog).key, /purchase-one/)
    get(PurchaseRows).props.onSelect('purchase-two')
    assert.equal(get(PurchaseDialog).props.id, 'purchase-two')
    assert.match(get(PurchaseDialog).key, /purchase-two/)
    get(PurchaseDialog).props.onClose()
    assert.equal(
      render().some((node) => node.type === PurchaseDialog),
      false,
    )
    assert.equal(
      render().filter((node) => node.props.className === 'toolbar').length,
      1,
    )
    assert.equal(
      render().filter((node) => node.props.className === 'panel').length,
      1,
    )
    assert.match(
      get('p').props.children,
      /Confirma los pagos desde el detalle de cada compra/,
    )
    console.log('PURCHASE_TABLE_CONTRACT_OK')
  })
}
