import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as React from 'react'

if (!process.execArgv.includes('--experimental-test-module-mocks')) {
  test('inventory isolated characterization', () => {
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
    assert.match(result.stdout, /INVENTORY_CONTRACT_OK/)
  })
} else {
  // Slot mocks characterize callbacks only, not React/browser lifecycle.
  const states: unknown[] = []
  let cursor = 0
  const calls: any[] = []
  const errors: string[] = []
  let lastOperation = Promise.resolve()
  let fail = false
  const query = {
    isPending: false,
    error: null,
    data: {
      tickets: ['available', 'blocked', 'reserved', 'paid', 'reviewing'].map(
        (state, number) => ({ state, number }),
      ),
    },
    refetch: () => calls.push('refresh'),
  }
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
          (value: any) => {
            states[index] =
              typeof value === 'function' ? value(states[index]) : value
          },
        ]
      },
    },
  })
  mock.module('../hooks/useAdmin.tsx', {
    namedExports: {
      useAdminQuery: (kind: string, key: string, load: () => unknown) => {
        calls.push([kind, key])
        load()
        return query
      },
      useAdminAction: () => action,
    },
  })
  mock.module('../../raffles/services/server.ts', {
    namedExports: {
      adminInventory: (args: unknown) => {
        calls.push(args)
      },
      blockTickets: async (args: unknown) => {
        calls.push(['block', args])
        if (fail) throw new Error('server rejected')
        return true
      },
      unblockTickets: async (args: unknown) => {
        calls.push(['unblock', args])
        return true
      },
      exportInventory: async (args: unknown) => {
        calls.push(['export', args])
        if (fail) throw new Error('export rejected')
        return 'number,state\n0,available\n'
      },
    },
  })
  mock.module('./AdminDialog.tsx', {
    namedExports: { AdminDialog: () => null },
  })
  mock.module('./Feedback.tsx', {
    namedExports: { Feedback: () => null, ActionFeedback: () => null },
  })
  let blob: Blob | undefined
  let timer: (() => void) | undefined
  const anchor = { href: '', download: '', click: () => calls.push('click') }
  mock.method(URL, 'createObjectURL', (value: Blob) => {
    blob = value
    calls.push('url')
    return 'blob:inventory'
  })
  mock.method(URL, 'revokeObjectURL', (value: string) =>
    calls.push(['revoke', value]),
  )
  mock.method(globalThis, 'setTimeout', ((
    callback: () => void,
    delay: number,
  ) => {
    timer = callback
    calls.push(['timer', delay])
    return 1
  }) as any)
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      createElement: (tag: string) => {
        assert.equal(tag, 'a')
        return anchor
      },
    },
  })
  const { InventoryDialog } = await import('./InventoryDialog')
  const raffle = {
    id: 'fixture',
    title: 'Fixture',
    startNumber: 0,
    ticketCount: 250,
    status: 'active',
  }
  function render() {
    cursor = 0
    return InventoryDialog({
      raffle: raffle as any,
      onClose: () => calls.push('close'),
    })
  }
  function nodes(node: any): any[] {
    return !node || typeof node !== 'object'
      ? []
      : [node, ...React.Children.toArray(node.props?.children).flatMap(nodes)]
  }
  function field(type: string) {
    return nodes(render()).find((node) => node.type === type).props
  }
  function button(label: string) {
    const result = nodes(render()).find(
      (node) => node.type === 'button' && node.props.children === label,
    )
    assert.ok(result, label)
    return result.props
  }
  function selection(value: string) {
    field('textarea').onChange({ target: { value } })
  }
  async function click(label: string) {
    button(label).onClick()
    await lastOperation
  }
  async function search(value: string) {
    field('input').onChange({ target: { value } })
    field('form').onSubmit({ preventDefault() {} })
    await lastOperation
  }
  test('query, selection, errors, immutable UI and CSV contract', async () => {
    assert.equal(render().props.label, 'Inventario')
    assert.ok(
      calls.some(
        (call) =>
          JSON.stringify(call) ===
          JSON.stringify({ data: { id: 'fixture', from: 0, limit: 100 } }),
      ),
    )
    const tickets = nodes(render()).filter(
      (node) => node.type === 'button' && node.props.title,
    )
    assert.deepEqual(
      tickets.map((node) => node.props.disabled),
      [false, false, true, true, true],
    )
    tickets[0].props.onClick()
    tickets[1].props.onClick()
    assert.equal(field('textarea').value, '0,1')
    await click('Bloquear')
    assert.ok(
      calls.some(
        (call) =>
          JSON.stringify(call) ===
          JSON.stringify([
            'block',
            { data: { raffleId: 'fixture', tickets: [0, 1] } },
          ]),
      ),
    )
    assert.equal(field('textarea').value, '')
    selection('0,0')
    await click('Bloquear')
    assert.ok(errors.pop())
    assert.equal(field('textarea').value, '0,0')
    selection('2')
    fail = true
    await click('Bloquear')
    assert.equal(errors.pop(), 'server rejected')
    assert.equal(field('textarea').value, '2')
    fail = false
    await click('Desbloquear')
    assert.equal(field('textarea').value, '')
    await search('0,1')
    assert.equal(errors.pop(), 'Busca un único número inicial.')
    await search('0junk')
    assert.ok(errors.pop())
    await search('0')
    assert.equal(button('Anterior').disabled, true)
    await click('Siguiente')
    assert.equal(field('textarea').value, '')
    assert.ok(
      calls.some((call) => Array.isArray(call) && call[1] === 'fixture:100'),
    )
    await click('Siguiente')
    assert.equal(button('Siguiente').disabled, true)
    await click('Anterior')
    await click('Anterior')
    assert.equal(button('Anterior').disabled, true)
    for (const status of ['drawn', 'archived']) {
      raffle.status = status
      selection('0')
      assert.equal(button('Bloquear').disabled, true)
      assert.equal(field('textarea').disabled, true)
      assert.equal(button('Descargar CSV real').disabled, false)
    }
    raffle.status = 'active'
    action.busy = true
    assert.equal(button('Cerrar').disabled, true)
    assert.equal(render().props.busy, true)
    action.busy = false
    await click('Actualizar y limpiar selección')
    assert.equal(field('textarea').value, '')
    assert.ok(calls.includes('refresh'))
    await click('Descargar CSV real')
    assert.equal(anchor.href, 'blob:inventory')
    assert.equal(anchor.download, 'inventario-fixture.csv')
    assert.equal(blob?.type, 'text/csv;charset=utf-8')
    assert.equal(await blob.text(), 'number,state\n0,available\n')
    assert.ok(calls.includes('click'))
    assert.ok(
      calls.some(
        (call) =>
          Array.isArray(call) && call[0] === 'timer' && call[1] === 1000,
      ),
    )
    assert.equal(
      calls.some((call) => Array.isArray(call) && call[0] === 'revoke'),
      false,
    )
    timer!()
    assert.ok(calls.some((call) => Array.isArray(call) && call[0] === 'revoke'))
    const urls = calls.filter((call) => call === 'url').length
    fail = true
    await click('Descargar CSV real')
    assert.equal(errors.pop(), 'export rejected')
    assert.equal(calls.filter((call) => call === 'url').length, urls)
    await click('Cerrar')
    assert.ok(calls.includes('close'))
    console.log('INVENTORY_CONTRACT_OK')
  })
}
