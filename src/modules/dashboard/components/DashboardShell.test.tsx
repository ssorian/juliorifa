import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { createHash } from 'node:crypto'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { AdminIcon } from './AdminIcon'
import { DashboardSidebar } from './DashboardSidebar'
import { DashboardTopbar } from './DashboardTopbar'
import { DashboardHeading } from './DashboardHeading'

const tabs = [
  'Resumen',
  'Rifas',
  'Compras',
  'Ingresos',
  'Configuración',
] as const
const titles = [
  'Resumen de operación',
  'Tus rifas',
  'Compras y participantes',
  'Ingresos y resultados',
  'Métodos de pago',
]

// Isolate Workspace from server/auth imports; exercise its actual JSX with fixed
// state/date and inert content. No session, network or browser effects run here.
function workspace(tab: string, creating = false) {
  const source = readFileSync(
    new URL('../Dashboard.tsx', import.meta.url),
    'utf8',
  )
  const calls: unknown[] = []
  let state = 0
  const empty = () => null
  const code = ts.transpileModule(
    source.slice(source.indexOf('function Workspace()')),
    {
      compilerOptions: {
        jsx: ts.JsxEmit.React,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText
  const tree = runInNewContext(code + '\nWorkspace()', {
    React,
    tabs,
    AdminIcon,
    DashboardSidebar,
    DashboardTopbar,
    DashboardHeading,
    useState: () => [
      state++ === 0 ? creating : tab,
      (value: unknown) => calls.push(value),
    ],
    useEffect: empty,
    Date: class extends Date {
      constructor() {
        super('2026-06-01T02:00:00Z')
      }
    },
    Intl,
    BetterAuthHeader: () => <span>AUTH SLOT</span>,
    Overview: empty,
    RafflesTable: empty,
    OrdersTable: empty,
    Income: empty,
    PaymentMethods: empty,
    RaffleEditor: empty,
  }) as React.ReactElement
  return { tree, calls }
}

for (const [index, tab] of tabs.entries()) {
  test(`shell preserves navigation, heading and creation affordance: ${tab}`, () => {
    const { tree, calls } = workspace(tab)
    const html = renderToStaticMarkup(tree)
    assert.deepEqual(calls, [])
    assert.ok(html.includes(`<h1>${titles[index]}</h1>`))
    assert.equal(html.includes('Crear rifa'), index < 2)
    assert.ok(
      html.includes(
        `href="#${tab.toLowerCase()}" class="active" aria-current="page"`,
      ),
    )
    assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1)
    assert.ok(html.includes('href="#admin-main"'))
    assert.equal((html.match(/href="\/"/g) ?? []).length, 2)
    assert.ok(html.includes('31 may 2026'))
    assert.ok(html.indexOf('31 may 2026') < html.indexOf('AUTH SLOT'))
    for (const label of tabs)
      assert.ok(html.includes(`href="#${label.toLowerCase()}"`))
    const baseline = [
      '378057619b0a71e631d479e64682a7c5bd3952a7375f7bdb6e63078e8eee39be',
      '85016897411cb880cbd733aa80e6aca0874be6a9460504148f4c4d60a18d68af',
      '4de0ca4dfb09b6b2beb8e665706a814ad925cf825b87b2e1d7b64e008ce327bf',
      'bba4a639f8111a1e0355ca55e8546a84c640150134de4bc4564756e8e784c2a1',
      '4f2886b5ad89ac1afcfe540ca2536c222b04900e5f0c2e8c0c6db109d8a2ab4f',
    ]
    assert.equal(
      createHash('sha256').update(html).digest('hex'),
      baseline[index],
    )
  })
}

type NodeProps = {
  children?: React.ReactNode
  href?: string
  onClick?: () => void
}
function elements(node: React.ReactNode): React.ReactElement<NodeProps>[] {
  return React.Children.toArray(node).flatMap((child) =>
    React.isValidElement<NodeProps>(child)
      ? [child, ...elements(child.props.children)]
      : [],
  )
}

test('sidebar and create callbacks run only on explicit actions', () => {
  const selected: string[] = []
  let created = 0
  const sidebar = DashboardSidebar({
    tabs,
    tab: 'Compras',
    onSelect: (tab) => selected.push(tab),
  })
  const heading = DashboardHeading({
    tab: 'Rifas',
    onCreate: () => {
      created++
    },
  })
  renderToStaticMarkup(
    <>
      {sidebar}
      {heading}
    </>,
  )
  assert.deepEqual(selected, [])
  assert.equal(created, 0)
  for (const tab of tabs) {
    const link = elements(sidebar).find(
      (element) => element.props.href === '#' + tab.toLowerCase(),
    )
    assert.ok(link?.props.onClick)
    link.props.onClick()
  }
  assert.deepEqual(selected, tabs)
  const button = elements(heading).find((element) => element.type === 'button')
  assert.ok(button?.props.onClick)
  button.props.onClick()
  assert.equal(created, 1)
})
