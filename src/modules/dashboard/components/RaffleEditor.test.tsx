import test, { mock } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as React from 'react'

if (!process.execArgv.includes('--experimental-test-module-mocks')) {
  test('raffle editor isolated characterization', () => {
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
    assert.match(result.stdout, /EDITOR_CONTRACT_OK/)
  })
} else {
  // Slot/effect mocks exercise callbacks and dependency cleanup, not React lifecycle.
  const slots: any[] = []
  const effects: { deps: unknown[]; cleanup?: () => void }[] = []
  let pending: (() => void)[] = []
  let cursor = 0
  let effectCursor = 0
  const calls: any[] = []
  const errors: string[] = []
  const revoked: string[] = []
  let urlCount = 0
  let failure = ''
  let uploadCount = 0
  let operation = Promise.resolve()
  const action = {
    busy: false,
    refresh: async () => {
      calls.push(['refresh'])
    },
    run: (fn: () => Promise<unknown>, message: string) => {
      operation = fn().then(
        () => {
          calls.push(['success', message])
        },
        (error: Error) => {
          errors.push(error.message)
        },
      )
      return operation
    },
  }
  mock.module('react', {
    namedExports: {
      ...React,
      useState: (initial: unknown) => {
        const index = cursor++
        if (!(index in slots)) slots[index] = initial
        return [
          slots[index],
          (value: any) => {
            slots[index] =
              typeof value === 'function' ? value(slots[index]) : value
          },
        ]
      },
      useRef: (initial: unknown) => {
        const index = cursor++
        if (!(index in slots)) slots[index] = { current: initial }
        return slots[index]
      },
      useEffect: (fn: () => (() => void) | undefined, deps: unknown[]) => {
        const index = effectCursor++
        if (
          !effects[index] ||
          deps.some((dep, i) => dep !== effects[index].deps[i])
        ) {
          pending.push(() => {
            effects[index]?.cleanup?.()
            effects[index] = { deps, cleanup: fn() }
          })
        }
      },
    },
  })
  const fixture = {
    id: '00000000-0000-4000-8000-000000000020',
    title: 'Producto',
    description: 'Descripción',
    priceCents: 7525,
    feeBps: 125,
    prizeCostCents: 12345,
    expensesCents: 678,
    ticketCount: 100,
    startNumber: 0,
    status: 'active',
    salesDeadline: '2030-02-01T18:30:45.123Z',
    drawAt: '2030-02-02T19:45:56.789Z',
    features: [{ title: 'Original', description: 'Detalle' }],
    images: [{ key: 'existing', alt: 'Existente', mediaUrl: '/existing' }],
  }
  function response(data: any) {
    return {
      ...fixture,
      ...data,
      images: data.images.map((image: any) => ({
        ...image,
        mediaUrl: `/${image.key}`,
      })),
    }
  }
  mock.module('../../raffles/services/server.ts', {
    namedExports: {
      createRaffle: async ({ data }: any) => {
        calls.push(['create', data])
        if (failure === 'create') throw new Error('create failed')
        return response(data)
      },
      updateRaffle: async ({ data }: any) => {
        calls.push(['update', data])
        if (
          failure === 'update' ||
          (failure === 'final' && data.status === 'active')
        )
          throw new Error('update failed')
        return response(data)
      },
    },
  })
  mock.module('../hooks/useAdmin.tsx', {
    namedExports: { useAdminAction: () => action },
  })
  mock.module('./AdminDialog.tsx', {
    namedExports: { AdminDialog: () => null },
  })
  mock.module('./Feedback.tsx', {
    namedExports: { ActionFeedback: () => null },
  })
  mock.module('./RaffleEditorPreview.tsx', {
    namedExports: { RaffleEditorPreview: () => null },
  })
  mock.method(URL, 'createObjectURL', () => `blob:editor-${++urlCount}`)
  mock.method(URL, 'revokeObjectURL', (url: string) => revoked.push(url))
  mock.method(globalThis, 'fetch', async (url: any, options: any) => {
    calls.push(['upload', url, options])
    uploadCount++
    return {
      ok: failure !== 'upload' && !(failure === 'second' && uploadCount === 2),
      json: async () => ({ key: `asset-${uploadCount}` }),
    } as Response
  })
  const { RaffleEditor } = await import('./RaffleEditor')
  let raffle: any = null
  function render(): any {
    cursor = 0
    effectCursor = 0
    const tree = RaffleEditor({ raffle, onClose: () => calls.push(['close']) })
    if (pending.length) {
      const tasks = pending
      pending = []
      tasks.forEach((fn) => fn())
      return render()
    }
    return tree
  }
  function nodes(node: any): any[] {
    return !node || typeof node !== 'object'
      ? []
      : [node, ...React.Children.toArray(node.props?.children).flatMap(nodes)]
  }
  function find(predicate: (node: any) => boolean) {
    const node = nodes(render()).find(predicate)
    assert.ok(node)
    return node.props
  }
  function button(label: string) {
    return find(
      (node) =>
        node.type === 'button' &&
        (node.props['aria-label'] === label || node.props.children === label),
    )
  }
  function input(value: string) {
    return find((node) => node.type === 'input' && node.props.value === value)
  }
  function change(value: string, next: string) {
    input(value).onChange({ target: { value: next } })
  }
  function add(files: File[]) {
    const target = { files, value: 'selected' }
    find((node) => node.props?.type === 'file').onChange({ target })
    assert.equal(target.value, '')
    render()
  }
  async function save() {
    find((node) => node.type === 'form').onSubmit({ preventDefault() {} })
    await operation
    render()
  }
  function reset(value: any = null) {
    effects.forEach((effect) => effect.cleanup?.())
    effects.length =
      slots.length =
      calls.length =
      errors.length =
      revoked.length =
        0
    pending = []
    raffle = value
    failure = ''
    uploadCount = 0
    action.busy = false
    render()
  }
  function prepare() {
    change('', 'Nuevo')
    const dates = nodes(render()).filter(
      (node) => node.props?.type === 'datetime-local',
    )
    dates[0].props.onChange({ target: { value: '2030-02-02T13:45' } })
    dates[1].props.onChange({ target: { value: '2030-02-01T12:30' } })
    find((node) => node.type === 'select').onChange({
      target: { value: 'active' },
    })
  }
  const png = (name: string) =>
    new File(['fixture'], name, { type: 'image/png' })
  test('fields, ISO preservation, callbacks, validation, immutable and busy presentation', async () => {
    reset(fixture)
    for (const value of [
      'Producto',
      '75.25',
      '125',
      '123.45',
      '6.78',
      '100',
      '0',
      '2030-02-01T12:30',
      '2030-02-02T13:45',
    ])
      assert.ok(input(value))
    button('Añadir característica').onClick()
    find((node) => node.props?.['aria-label'] === 'Característica 2').onChange({
      target: { value: 'Nueva' },
    })
    find((node) => node.props?.['aria-label'] === 'Detalle 2').onChange({
      target: { value: 'Texto' },
    })
    await save()
    const data = calls.find((call) => call[0] === 'update')[1]
    assert.deepEqual(data, {
      ...fixture,
      images: [{ key: 'existing', alt: 'Existente' }],
      features: [...fixture.features, { title: 'Nueva', description: 'Texto' }],
    })
    button('Quitar característica 1').onClick()
    assert.equal(
      find((node) => node.props?.['aria-label'] === 'Característica 1').value,
      'Nueva',
    )
    change('75.25', '80.01')
    change('2030-02-02T13:45', '2030-02-03T10:00')
    calls.length = 0
    await save()
    assert.equal(calls[0][1].priceCents, 8001)
    assert.equal(calls[0][1].drawAt, '2030-02-03T16:00:00.000Z')
    add([
      new File([], 'empty.png', { type: 'image/png' }),
      new File(['a'], 'bad.gif', { type: 'image/gif' }),
      new File([new Uint8Array(2097153)], 'large.png', { type: 'image/png' }),
    ])
    assert.match(
      find((node) => node.props?.role === 'alert').children,
      /Imagen inválida/,
    )
    assert.equal(
      nodes(render()).filter((node) => node.type === 'img').length,
      1,
    )
    for (const status of ['drawn', 'archived']) {
      reset({ ...fixture, status })
      assert.equal(find((node) => node.type === 'fieldset').disabled, true)
      assert.equal(find((node) => node.type === 'select').value, 'archived')
      add([png('ignored')])
      assert.equal(
        nodes(render()).filter((node) => node.type === 'img').length,
        1,
      )
    }
    reset(fixture)
    action.busy = true
    assert.equal(render().props.busy, true)
    for (const label of ['Cerrar', 'Cancelar', 'Guardar rifa'])
      assert.equal(button(label).disabled, true)
    assert.equal(find((node) => node.type === 'fieldset').disabled, true)
    add([png('ignored')])
    assert.equal(
      nodes(render()).filter((node) => node.type === 'img').length,
      1,
    )
    action.busy = false
    button('Cancelar').onClick()
    assert.deepEqual(calls, [['close']])
  })
  test('draft UUID precedes upload; partial success removes only attached files and retry retains UUID', async () => {
    reset()
    prepare()
    const first = png('first.png'),
      second = png('second.png')
    add([first, second])
    failure = 'second'
    await save()
    assert.deepEqual(
      calls.map((call) => call[0]),
      ['create', 'refresh', 'upload', 'update', 'refresh', 'upload'],
    )
    assert.equal(calls[0][1].status, 'draft')
    assert.deepEqual(calls[0][1].images, [])
    assert.equal(calls[2][1], `/api/uploads/images/${fixture.id}`)
    assert.deepEqual(calls[2][2], {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'image/png' },
      body: first,
    })
    assert.equal(calls[3][1].status, 'draft')
    assert.match(errors[0], new RegExp(fixture.id))
    assert.equal(revoked.length, 1)
    assert.ok(button('Seleccionar second.png'))
    calls.length = 0
    failure = ''
    await save()
    assert.deepEqual(
      calls.map((call) => call[0]),
      ['upload', 'update', 'refresh', 'update', 'success'],
    )
    assert.equal(calls[0][2].body, second)
    assert.equal(calls[3][1].id, fixture.id)
    assert.equal(calls[3][1].status, 'active')
    assert.deepEqual(
      calls[3][1].images.map((image: any) => image.key),
      ['asset-1', 'asset-3'],
    )
    assert.equal(revoked.length, 2)
  })
  test('upload, attach and final-update failures preserve actual retry behavior, without rollback', async () => {
    for (const fail of ['upload', 'update', 'final']) {
      reset()
      prepare()
      add([png('pending.png')])
      failure = fail
      await save()
      assert.equal(calls.filter((call) => call[0] === 'create').length, 1)
      assert.equal(errors.length, 1)
      assert.ok(
        nodes(render()).some(
          (node) =>
            node.type === 'p' &&
            JSON.stringify(node.props.children).includes(fixture.id),
        ),
      )
      const uploads = uploadCount
      calls.length = 0
      failure = ''
      await save()
      assert.equal(
        calls.some((call) => call[0] === 'create'),
        false,
      )
      // Failed attachment leaves the file pending: retry uploads again, not reuse its asset key.
      assert.equal(uploadCount, uploads + (fail === 'final' ? 0 : 1))
      assert.equal(calls.at(-2)[1].id, fixture.id)
      assert.equal(calls.at(-2)[1].status, 'active')
    }
    reset(fixture)
    button('Quitar Existente').onClick()
    add([png('new.png')])
    failure = 'update'
    await save()
    assert.deepEqual(
      calls.map((call) => call[0]),
      ['update'],
    )
    assert.deepEqual(calls[0][1].images, [])
    calls.length = 0
    failure = ''
    await save()
    assert.deepEqual(
      calls.map((call) => call[0]),
      ['update', 'upload', 'update', 'refresh', 'update', 'success'],
    )
    assert.deepEqual(calls[2][1].images, [{ key: 'asset-1', alt: 'new.png' }])
  })
  test('object URLs are reused, removed and cleaned by registered unmount callback', () => {
    reset(fixture)
    add([png('one.png'), png('two.png')])
    const urls = nodes(render())
      .filter((node) => node.type === 'img')
      .map((node) => node.props.src)
    const created = urlCount
    render()
    assert.equal(urlCount, created)
    button('Seleccionar two.png').onClick()
    assert.equal(button('Seleccionar two.png')['aria-pressed'], true)
    button('Quitar one.png').onClick()
    render()
    assert.deepEqual(revoked, [urls[1]])
    button('Quitar Existente').onClick()
    render()
    assert.deepEqual(revoked, [urls[1]])
    effects.forEach((effect) => effect.cleanup?.())
    assert.deepEqual(revoked, [urls[1], urls[2]])
    console.log('EDITOR_CONTRACT_OK')
  })
}
