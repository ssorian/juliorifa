import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'
import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ConfiguredMethod } from './domain'

if (!process.execArgv.includes('--experimental-test-module-mocks')) {
  test('payment methods isolated characterization', () => {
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
    assert.match(result.stdout, /list, new\/edit inputs and explicit callbacks/)
  })
} else {
  // Hook slots characterize presentation/callbacks, not React lifecycle or authorization.
  const states: unknown[] = []
  let cursor = 0
  const calls: unknown[] = []
  let succeeds = true
  const row: ConfiguredMethod = {
    id: 'fixture',
    type: 'card',
    bank: 'Banco fixture',
    beneficiary: 'Beneficiario fixture',
    number: '1234567890123456',
    instructions: 'Referencia fixture',
    active: true,
  }
  let data: ConfiguredMethod[] | undefined = [row]
  const action = {
    busy: false,
    error: '',
    notice: '',
    run: async (operation: () => unknown, message: string) => {
      calls.push(message)
      await operation()
      return succeeds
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
  mock.module('../dashboard/hooks/useAdmin.tsx', {
    namedExports: {
      useAdminQuery: (kind: string, params: string) => {
        assert.equal(kind, 'payment-methods')
        assert.equal(params, '')
        return { data, isPending: !data, error: null }
      },
      useAdminAction: () => action,
    },
  })
  mock.module('./BusinessContact.tsx', {
    namedExports: { BusinessContactSettings: () => null },
  })
  mock.module('./server.ts', {
    namedExports: Object.fromEntries(
      [
        'adminPaymentMethods',
        'addPaymentMethod',
        'editPaymentMethod',
        'activatePaymentMethod',
      ].map((name) => [
        name,
        (args: unknown) => {
          calls.push([name, args])
        },
      ]),
    ),
  })
  const stylesheet = new URL('./styles.css', import.meta.url).href
  const loader = registerHooks({
    load(url, context, next) {
      return url === stylesheet
        ? { format: 'module', source: 'export {}', shortCircuit: true }
        : next(url, context)
    },
  })
  const { PaymentMethods } = await import('./PaymentMethods')
  loader.deregister()
  function render() {
    cursor = 0
    return PaymentMethods()
  }
  function nodes(node: any): any[] {
    if (!node || typeof node !== 'object') return []
    if (typeof node.type === 'function') return nodes(node.type(node.props))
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
  function field(type: string, index = 0) {
    return nodes(render()).filter((node) => node.type === type)[index].props
  }
  async function submit() {
    let prevented = false
    await field('form').onSubmit({
      preventDefault: () => {
        prevented = true
      },
    })
    assert.equal(prevented, true)
  }
  test('list, new/edit inputs and explicit callbacks preserve the contract', async () => {
    let html = renderToStaticMarkup(render())
    assert.match(html, /Tarjeta · Banco fixture/)
    assert.match(html, /Referencia fixture/)
    assert.match(html, /Agregar destino/)
    assert.equal(calls.length, 0)
    assert.deepEqual(
      nodes(render())
        .filter((node) => node.type === 'option')
        .map((node) => node.props.value),
      ['clabe', 'card', 'account'],
    )
    assert.equal(field('input', 0).required, true)
    assert.equal(field('input', 0).maxLength, 100)
    assert.equal(field('input', 1).required, true)
    assert.equal(field('input', 1).maxLength, 200)
    assert.equal(field('textarea').maxLength, 2000)
    for (const [type, pattern, maxLength] of [
      ['clabe', '[0-9]{18}', 18],
      ['card', '[0-9]{16}', 16],
      ['account', '[0-9]{1,20}', 20],
    ]) {
      field('select').onChange({ target: { value: type } })
      const number = field('input', 2)
      assert.equal(number.pattern, pattern)
      assert.equal(number.maxLength, maxLength)
      assert.equal(number.inputMode, 'numeric')
      assert.equal(number.required, true)
    }
    for (const [index, value] of [
      'Banco nuevo',
      'Nombre nuevo',
      '123',
    ].entries())
      field('input', index).onChange({ target: { value } })
    field('textarea').onChange({ target: { value: 'Nota nueva' } })
    await submit()
    assert.deepEqual(calls.splice(0), [
      'Destino guardado',
      [
        'addPaymentMethod',
        {
          data: {
            type: 'account',
            bank: 'Banco nuevo',
            beneficiary: 'Nombre nuevo',
            number: '123',
            instructions: 'Nota nueva',
          },
        },
      ],
    ])
    assert.equal(field('input', 0).value, '')
    button('Editar').onClick()
    assert.match(renderToStaticMarkup(render()), /Editar destino/)
    assert.equal(field('input', 2).value, row.number)
    succeeds = false
    await submit()
    assert.deepEqual(calls.splice(0), [
      'Destino guardado',
      [
        'editPaymentMethod',
        {
          data: {
            id: row.id,
            type: row.type,
            bank: row.bank,
            beneficiary: row.beneficiary,
            number: row.number,
            instructions: row.instructions,
          },
        },
      ],
    ])
    assert.match(renderToStaticMarkup(render()), /Cancelar edición/)
    button('Cancelar edición').onClick()
    assert.equal(calls.length, 0)
    button('Desactivar').onClick()
    assert.deepEqual(calls.splice(0), [
      'Estado actualizado',
      ['activatePaymentMethod', { data: { id: row.id, active: false } }],
    ])
    data = [{ ...row, active: false }]
    button('Activar').onClick()
    assert.deepEqual(calls.splice(0), [
      'Estado actualizado',
      ['activatePaymentMethod', { data: { id: row.id, active: true } }],
    ])
    html = renderToStaticMarkup(render())
    assert.match(html, /no se recuperan cuentas legacy/)
    action.busy = true
    assert.ok(
      nodes(render())
        .filter((node) => node.type === 'button')
        .every((node) => node.props.disabled),
    )
    data = []
    assert.match(renderToStaticMarkup(render()), /bancaria legacy del servidor/)
    data = undefined
    assert.equal(
      nodes(render()).some((node) => node.type === 'form'),
      false,
    )
    assert.equal(calls.length, 0)
  })
}
