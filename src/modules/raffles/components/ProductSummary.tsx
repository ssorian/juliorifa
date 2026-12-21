import type { ReactNode } from 'react'
import { formatDate } from '../../../lib/utils/date'
import { money } from '../../../lib/utils/money'
import type { PublicRaffleDTO } from '../types/public'

type ProductSummaryProps = {
  raffle: Pick<
    PublicRaffleDTO,
    'title' | 'description' | 'priceCents' | 'drawAt' | 'salesDeadline'
  >
  children: ReactNode
}

export function ProductSummary({ raffle, children }: ProductSummaryProps) {
  return (
    <div className="detail-info">
      <h1>{raffle.title.toLocaleUpperCase('es-MX')}</h1>
      <p className="detail-description">{raffle.description}</p>
      <dl className="detail-facts">
        <div className="detail-price">
          <dt>Precio por boleto</dt>
          <dd>{money(raffle.priceCents)}</dd>
        </div>
        <div>
          <dt>Cierre de venta</dt>
          <dd>{formatDate(raffle.salesDeadline)}</dd>
        </div>
        <div>
          <dt>Sorteo programado</dt>
          <dd>{formatDate(raffle.drawAt)}</dd>
        </div>
      </dl>
      {children}
    </div>
  )
}
