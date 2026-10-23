import assert from 'node:assert/strict'
import { renderToString } from 'react-dom/server'
import { RevenueChart } from '../components/RevenueChart'
import { validateImageFile } from './image'
import { publicRoute, adminTab } from '../../raffles/lib/navigation'

assert.throws(
  () => validateImageFile({ type: 'image/svg+xml', size: 100 }),
  /PNG/,
)
assert.throws(
  () => validateImageFile({ type: 'image/png', size: 2097153 }),
  /2 MB/,
)
assert.doesNotThrow(() =>
  validateImageFile({ type: 'image/webp', size: 2097152 }),
)
// Same 14 chart days and paid amount as the historical parity case,
// expressed directly in the current presentation contract (integer cents).
const chart = renderToString(
  RevenueChart({
    chart: Array.from({ length: 14 }, (_, i) => ({
      date: `2026-${i < 13 ? `06-${18 + i}` : '07-01'}`,
      paidCents: i === 12 ? 50000 : 0,
      orders: i === 12 ? 1 : 0,
    })),
  }),
)
const titles = [...chart.matchAll(/<title>(.*?)<\/title>/g)]
assert.equal(titles.length, 15)
assert.ok(titles.every((title) => !title[1].includes('<!--')))
assert.match(chart, /<title>18 jun 2026: [^<]+<\/title>/)
assert.equal(publicRoute('#rifa/iphone-16-pro-max').id, 'iphone')
assert.equal(publicRoute('#como-funciona').section, 'como-funciona')
assert.equal(publicRoute('#rifa/demo-123').id, 'demo-123')
assert.equal(adminTab('#compras'), 'Compras')
assert.equal(adminTab('#invalid'), 'Resumen')
console.log('PASS: image limits, chart SSR titles, hash navigation')
