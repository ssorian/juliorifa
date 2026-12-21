import type { PurchaseDTO } from '../../purchases/types'
import { formatDate } from '../../../lib/utils/date'
import { money } from '../../../lib/utils/money'
import { StatusPill } from './StatusPill'
import { AdminIcon } from './AdminIcon'

import { initials } from '../lib/initials'

export { initials } from '../lib/initials'

export { StatusPill } from './StatusPill'

export function adminDate(value: string) {
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(new Date(value))
    .replaceAll(' de ', ' ')
}
export function PurchaseRows({
  orders,
  compact = false,
  onSelect,
}: {
  orders: PurchaseDTO[]
  compact?: boolean
  onSelect: (id: string) => void
}) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>COMPRADOR</th>
            <th>RIFA</th>
            <th>BOLETOS</th>
            <th>IMPORTE</th>
            <th>ESTADO</th>
            {!compact && <th>FECHA</th>}
            <th>
              <span className="sr-only">Detalle</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr
              key={order.id}
              className="purchase-row"
              onClick={() => onSelect(order.id)}
            >
              <td>
                <div className="buyer-cell">
                  <span className="avatar">
                    {initials(order.customer?.name ?? 'Cliente')}
                  </span>
                  <div>
                    <strong>
                      {order.customer?.name ?? 'Cliente no disponible'}
                    </strong>
                    <small title={order.id}>{order.id.slice(0, 8)}</small>
                  </div>
                </div>
              </td>
              <td>
                <span className="table-product">
                  {order.raffleTitle ?? order.raffleId}
                </span>
              </td>
              <td>{order.tickets.length.toLocaleString('es-MX')}</td>
              <td className="money-cell">{money(order.totalCents)}</td>
              <td>
                <StatusPill status={order.status} />
                {!compact && order.status === 'reviewing' && (
                  <small>
                    {order.proofReceivedAt
                      ? `Comprobante recibido: ${formatDate(order.proofReceivedAt)}`
                      : 'Sin fecha de recepción del comprobante'}
                  </small>
                )}
              </td>
              {!compact && <td>{adminDate(order.createdAt)}</td>}
              <td>
                <button
                  className="icon-button"
                  aria-label={`Ver compra ${order.id}`}
                  onClick={(event) => {
                    event.stopPropagation()
                    onSelect(order.id)
                  }}
                >
                  <AdminIcon name="eye" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
