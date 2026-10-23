import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as React from 'react'

if (!process.execArgv.includes('--experimental-test-module-mocks')) {
  test('admin purchase dialog isolated characterization', () => {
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
    assert.match(result.stdout, /PURCHASE_DIALOG_CONTRACT_OK/)
  })
} else {
  // Hook slots exercise rendered props and callbacks, not React lifecycle or real authorization.
  const states: unknown[] = []
  let cursor = 0
  const calls: unknown[] = []
  const order = {
    raffleId: 'raffle-fixture',
    status: 'reviewing',
    proofReceivedAt: '2025-01-01',
    proofVerified: true,
    totalCents: 12000,
    paymentInstructions: { bank: 'Banco snapshot' },
  }
  const query = {
    data: order as typeof order | undefined,
    isPending: false,
    isFetching: false,
    error: null,
    refetch: () => calls.push('refresh purchase'),
  }
  const audit = {
    data: [],
    isPending: false,
    error: null,
    refetch: () => calls.push('refresh audit'),
  }
  let serverStatus = 'paid'
  let responseOK = true
  let confirmed = true
  let lastOperation = Promise.resolve()
  const errors: string[] = []
  const action = {
    busy: false,
    run: (operation: () => Promise<unknown>, message: string) => {
      lastOperation = operation().then(
        () => {
          calls.push(message)
        },
        (error: Error) => {
          errors.push(error.message)
        },
      )
      return lastOperation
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
    },
  })
  mock.module('../hooks/useAdmin.tsx', {
    namedExports: {
      useAdminQuery: (kind: string, id: string) => {
        if (kind === 'purchase' || kind === 'audit')
          assert.equal(id, 'purchase-fixture')
        return kind === 'purchase'
          ? query
          : kind === 'audit'
            ? audit
            : { data: { title: 'Rifa fixture' } }
      },
      useAdminAction: () => action,
    },
  })
  mock.module('../../purchases/server.ts', {
    namedExports: {
      adminPurchase: () => {},
      purchaseAudit: () => {},
      adminPurchases: () => {},
      cancelAdminReservation: async (args: unknown) => {
        calls.push(args)
        return { status: serverStatus }
      },
    },
  })
  mock.module('../../raffles/services/server.ts', {
    namedExports: { adminRaffle: () => {}, adminRaffles: () => {} },
  })
  for (const name of [
    'AdminDialog',
    'PurchaseFacts',
    'PurchaseRows',
    'RaffleFilter',
    'ProofPreview',
    'AdminIcon',
  ]) {
    mock.module(`./${name}.tsx`, {
      namedExports: {
        [name]: ({ children }: { children?: React.ReactNode }) =>
          React.createElement('section', { 'data-component': name }, children),
      },
    })
  }
  mock.module('./Feedback.tsx', {
    namedExports: {
      Feedback: () => null,
      ActionFeedback: () => null,
      Pager: () => null,
    },
  })
  mock.method(globalThis, 'fetch', async (url: unknown, init: unknown) => {
    calls.push([url, init])
    return {
      ok: responseOK,
      json: async () => ({ status: serverStatus, error: 'Respuesta fallida' }),
    } as Response
  })
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      confirm: (message: string) => {
        calls.push(message)
        return confirmed
      },
    },
  })
  const { PurchaseDialog } = await import('./PurchaseDialog')
  const compatibility = await import('./Purchases')
  assert.equal(compatibility.PurchaseDialog, PurchaseDialog)
  function render() {
    cursor = 0
    return PurchaseDialog({
      id: 'purchase-fixture',
      onClose: () => calls.push('close'),
    })
  }
  function nodes(node: any): any[] {
    if (!node || typeof node !== 'object') return []
    return [
      node,
      ...React.Children.toArray(node.props?.children).flatMap(nodes),
    ]
  }
  function button(label: string) {
    const found = nodes(render()).find(
      (node) => node.type === 'button' && node.props.children === label,
    )
    assert.ok(found, label)
    return found.props
  }
  function reason(value: string) {
    const field = nodes(render()).find((node) => node.type === 'textarea')
    assert.equal(field.props.maxLength, 2000)
    field.props.onChange({ target: { value } })
  }
  async function click(label: string) {
    button(label).onClick()
    await lastOperation
  }
  test('preserves dialog props, guards, explicit actions and server outcomes', async () => {
    assert.equal(render().props.label, 'Detalle de compra')
    assert.equal(calls.length, 0)
    assert.equal(button('Confirmar pago').disabled, true)
    await click('Confirmar pago')
    assert.equal(calls.length, 0)
    reason('  Verificado  ')
    for (const flag of ['busy', 'fetching']) {
      action.busy = flag === 'busy'
      query.isFetching = flag === 'fetching'
      assert.equal(button('Confirmar pago').disabled, true)
      await click('Confirmar pago')
      assert.equal(calls.length, 0)
    }
    action.busy = false
    query.isFetching = false
    confirmed = false
    await click('Confirmar pago')
    assert.equal(calls.length, 1)
    assert.match(
      String(calls.pop()),
      /APROBAR compra purchase-fixture.*120.*Banco snapshot/,
    )
    confirmed = true
    await click('Confirmar pago')
    assert.deepEqual(calls[1], [
      '/api/purchases/purchase-fixture/approve',
      {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Verificado' }),
      },
    ])
    assert.equal(button('Confirmar pago').disabled, true)
    calls.length = 0
    reason('Rechazo')
    serverStatus = 'reviewing'
    await click('Cancelar compra y liberar boletos')
    assert.match(errors.pop()!, /servidor conserva estado reviewing/)
    assert.equal(button('Confirmar pago').disabled, false)
    responseOK = false
    await click('Cancelar compra y liberar boletos')
    assert.equal(errors.pop(), 'Respuesta fallida')
    responseOK = true
    serverStatus = 'rejected'
    await click('Cancelar compra y liberar boletos')
    assert.equal(button('Confirmar pago').disabled, true)
    calls.length = 0
    for (const status of ['paid', 'rejected', 'cancelled', 'expired']) {
      order.status = status
      assert.equal(
        nodes(render()).some((node) => node.type === 'textarea'),
        false,
      )
    }
    order.status = 'reviewing'
    order.proofVerified = false
    assert.equal(
      nodes(render()).some((node) => node.type === 'textarea'),
      false,
    )
    order.proofVerified = true
    order.proofReceivedAt = ''
    assert.equal(
      nodes(render()).some((node) => node.type === 'textarea'),
      false,
    )
    order.status = 'awaiting_proof'
    reason('  Cancelar  ')
    for (const flag of ['busy', 'fetching']) {
      action.busy = flag === 'busy'
      query.isFetching = flag === 'fetching'
      await click('Cancelar reserva y liberar boletos')
      assert.equal(calls.length, 0)
    }
    action.busy = false
    query.isFetching = false
    confirmed = false
    await click('Cancelar reserva y liberar boletos')
    assert.equal(calls.length, 1)
    calls.length = 0
    confirmed = true
    serverStatus = 'paid'
    await click('Cancelar reserva y liberar boletos')
    assert.equal(errors.pop(), 'El servidor no confirmó la cancelación.')
    assert.equal(button('Cancelar reserva y liberar boletos').disabled, false)
    for (const status of ['cancelled', 'expired']) {
      reason('  Cancelar  ')
      serverStatus = status
      calls.length = 0
      await click('Cancelar reserva y liberar boletos')
      assert.deepEqual(calls[1], {
        data: { id: 'purchase-fixture', reason: 'Cancelar' },
      })
      assert.equal(button('Cancelar reserva y liberar boletos').disabled, true)
    }
    calls.length = 0
    await click('Actualizar')
    assert.deepEqual(calls.splice(0), ['refresh purchase', 'refresh audit'])
    action.busy = true
    assert.equal(render().props.busy, true)
    assert.equal(button('Cerrar').disabled, true)
    assert.equal(button('Actualizar').disabled, true)
    action.busy = false
    await click('Cerrar')
    assert.deepEqual(calls.splice(0), ['close'])
    query.data = undefined
    query.isPending = true
    assert.equal(
      nodes(render()).some((node) => node.type === 'textarea'),
      false,
    )
    assert.equal(calls.length, 0)
    console.log('PURCHASE_DIALOG_CONTRACT_OK')
  })
}
