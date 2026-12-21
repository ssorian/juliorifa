import type { PurchaseDTO } from '../../purchases/types'
import { labels } from '../lib/admin'
import { Feedback, Pager } from './Feedback'
import { RaffleFilter } from './RaffleFilter'
import { PurchaseRows } from './PurchaseRows'
import { AdminIcon } from './AdminIcon'

export function PurchaseTableView({
  page,
  search,
  status,
  raffleId,
  sort,
  onSortChange,
  orders,
  pending,
  error,
  setPage,
  onSearchChange,
  onStatusChange,
  onRaffleChange,
  onSelect,
}: {
  page: number
  search: string
  status: string
  raffleId: string
  sort: 'newest' | 'review_oldest'
  onSortChange: (sort: 'newest' | 'review_oldest') => void
  orders: PurchaseDTO[] | undefined
  pending: boolean
  error: unknown
  setPage: (page: number) => void
  onSearchChange: (search: string) => void
  onStatusChange: (status: string) => void
  onRaffleChange: (raffleId: string) => void
  onSelect: (id: string) => void
}) {
  return (
    <>
      <div className="toolbar">
        <div className="search-control">
          <AdminIcon name="search" />
          <input
            aria-label="Buscar compra"
            placeholder="Nombre, correo o folio"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        <select
          aria-label="Estado de compra"
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
        >
          {[
            'all',
            'awaiting_proof',
            'reviewing',
            'paid',
            'rejected',
            'expired',
            'cancelled',
          ].map((s) => (
            <option key={s} value={s}>
              {labels[s] ?? 'Todos'}
            </option>
          ))}
        </select>
        <select
          aria-label="Orden de compras"
          value={sort}
          onChange={(e) => onSortChange(e.target.value as 'newest' | 'review_oldest')}
        >
          <option value="newest">Más recientes</option>
          <option value="review_oldest">Por confirmar: más antiguos primero</option>
        </select>
        <RaffleFilter value={raffleId} onChange={onRaffleChange} />
      </div>
      <section className="panel">
        <Feedback
          pending={pending}
          error={error}
          empty={orders?.length === 0}
        />
        {orders && <PurchaseRows orders={orders} onSelect={onSelect} />}
        <Pager page={page} setPage={setPage} hasNext={orders?.length === 8} />
      </section>
      <p className="section-note">
        Confirma los pagos desde el detalle de cada compra. Cancelar una compra
        en revisión libera sus boletos; los pagos confirmados forman parte de
        los ingresos cobrados. El orden por confirmar prioriza la recepción del
        comprobante más antiguo; las revisiones sin fecha van después y el resto
        de compras conserva el orden más reciente.
      </p>
    </>
  )
}
