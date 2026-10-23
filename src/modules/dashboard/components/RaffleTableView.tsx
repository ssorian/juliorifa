import type { ComponentProps } from 'react'
import type { AdminRaffle } from './RaffleEditor'
import type { adminFinancialMetrics } from '../services/backend'
import { money } from '../../../lib/utils/money'
import { labels } from '../lib/admin'
import { Feedback, Pager, ActionFeedback } from './Feedback'
import { AdminImage } from './AdminImage'
import { AdminIcon } from './AdminIcon'
import { adminDate } from './PurchaseRows'
import { StatusPill } from './StatusPill'

type RaffleTableViewProps = {
  raffles: AdminRaffle[] | undefined
  pending: boolean
  error: Error | null
  metrics: Awaited<ReturnType<typeof adminFinancialMetrics>> | undefined
  metricsError: Error | null
  archiveBusy: boolean
  archiveFeedback: ComponentProps<typeof ActionFeedback>
  page: number
  search: string
  status: string
  setPage: (page: number) => void
  onSearch: (search: string) => void
  onStatus: (status: string) => void
  onEdit: (raffle: AdminRaffle) => void
  onInventory: (raffle: AdminRaffle) => void
  onDraw: (raffle: AdminRaffle) => void
  onArchive: (raffle: AdminRaffle) => void
}

export function RaffleTableView({
  raffles,
  pending,
  error,
  metrics,
  metricsError,
  archiveBusy,
  archiveFeedback,
  page,
  search,
  status,
  setPage,
  onSearch,
  onStatus,
  onEdit,
  onInventory,
  onDraw,
  onArchive,
}: RaffleTableViewProps) {
  return (
    <>
      <div className="toolbar">
        <div className="search-control">
          <AdminIcon name="search" />
          <input
            aria-label="Buscar rifa"
            placeholder="Buscar producto o rifa"
            value={search}
            onChange={(e) => {
              onSearch(e.target.value)
            }}
          />
        </div>
        <select
          aria-label="Estado de rifa"
          value={status}
          onChange={(e) => {
            onStatus(e.target.value)
          }}
        >
          {[
            'all',
            'draft',
            'active',
            'scheduled',
            'paused',
            'closed',
            'drawn',
            'archived',
          ].map((s) => (
            <option key={s} value={s}>
              {labels[s] ?? 'Todos'}
            </option>
          ))}
        </select>
        <span className="toolbar-note">
          {raffles?.length ?? '—'} rifas en esta página
        </span>
      </div>
      <section className="panel">
        <Feedback
          pending={pending}
          error={error}
          empty={raffles?.length === 0}
        />
        {raffles && (
          <div className="table-scroll">
            <table className="raffle-table">
              <thead>
                <tr>
                  <th>PRODUCTO</th>
                  <th>ESTADO</th>
                  <th>FECHA DEL SORTEO</th>
                  <th>PRECIO / BOLETO</th>
                  <th>DISPONIBILIDAD</th>
                  <th>INGRESOS COBRADOS</th>
                  <th>ACCIONES</th>
                </tr>
              </thead>
              <tbody>
                {raffles.map((r) => {
                  const metric = metrics?.raffles.find(
                    (item) => item.id === r.id,
                  )
                  return (
                    <tr key={r.id}>
                      <td>
                        <div className="raffle-product">
                          <AdminImage
                            url={r.images[0]?.mediaUrl}
                            alt={r.title}
                          />
                          <div>
                            <strong>{r.title}</strong>
                            <small>
                              {r.features[0]
                                ? `${r.features[0].title} · ${r.features[0].description}`
                                : 'Producto personalizado'}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        {r.completed ? (
                          <span className="status-pill">Terminada</span>
                        ) : (
                          <StatusPill status={r.status} />
                        )}
                      </td>
                      <td>{adminDate(r.drawAt)}</td>
                      <td className="money-cell">{money(r.priceCents)}</td>
                      <td className="ticket-breakdown">
                        <strong>
                          {metric?.stock.available.toLocaleString('es-MX') ??
                            '—'}{' '}
                          disponibles
                        </strong>
                        <small>
                          {metric?.stock.sold.toLocaleString('es-MX') ?? '—'}{' '}
                          vendidos ·{' '}
                          {metric
                            ? (
                                metric.stock.reserved + metric.stock.reviewing
                              ).toLocaleString('es-MX')
                            : '—'}{' '}
                          reservados
                        </small>
                        <div className="mini-progress">
                          <span
                            style={{
                              width: `${((metric?.stock.sold ?? 0) / r.ticketCount) * 100}%`,
                            }}
                          />
                        </div>
                      </td>
                      <td className="money-cell">
                        {metric ? money(metric.paidCents) : '—'}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="icon-button"
                            aria-label={`Editar ${r.title}`}
                            onClick={() => onEdit(r)}
                          >
                            <AdminIcon name="edit" />
                          </button>
                          <button
                            className="button ghost"
                            onClick={() => onInventory(r)}
                          >
                            Boletos
                          </button>
                          <button
                            className="button ghost draw-row-button"
                            onClick={() => onDraw(r)}
                          >
                            <AdminIcon
                              name={r.status === 'drawn' ? 'eye' : 'ticket'}
                            />
                            {r.status === 'drawn'
                              ? 'Ver resultado'
                              : 'Realizar sorteo'}
                          </button>
                          {(r.completed || r.canArchive) && (
                            <button
                              className="button ghost retire-row-button"
                              disabled={archiveBusy || !r.canArchive}
                              onClick={() => onArchive(r)}
                            >
                              <AdminIcon name="archive" />
                              {r.archiveWithoutDraw
                                ? 'Retirar del catálogo sin sorteo'
                                : 'Retirar del catálogo'}
                            </button>
                          )}
                        </div>
                        {r.completed && !r.canArchive && (
                          <small>
                            Retiro requiere rifa totalmente vacía, resultado o
                            ambas fechas cumplidas sin pagos ni compras
                            pendientes.
                          </small>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={page} setPage={setPage} hasNext={raffles?.length === 20} />
      </section>
      <ActionFeedback {...archiveFeedback} />
      <Feedback error={metricsError} />
      <p className="section-note">
        Los cambios se guardan en servidor. Los boletos reservados aún no
        cuentan como vendidos; las compras históricas conservan su precio
        original.
      </p>
    </>
  )
}
