import type { ReactNode } from 'react'
import { formatDate } from '../../../lib/utils/date'
import { money } from '../../../lib/utils/money'
import type { PublicRaffleDTO } from '../types/public'

type ProductSummaryProps = {
  raffle: Pick<
    PublicRaffleDTO,
    'title' | 'description' | 'priceCents' | 'drawAt' | 'salesDeadline'
  >
  terminal: boolean
  children: ReactNode
}

export function ProductSummary({
  raffle,
  terminal,
  children,
}: ProductSummaryProps) {
  return (
    <div className="detail-info">
      {!terminal && <p className="eyebrow">// TU PRÓXIMO UPGRADE</p>}
      <h1>{raffle.title.toLocaleUpperCase('es-MX')}</h1>
      <p>{raffle.description}</p>
      <div className="detail-stats">
        <div>
          <span>Precio por boleto</span>
          <strong className="price">{money(raffle.priceCents)}</strong>
        </div>
        <div>
          <span>Fecha programada</span>
          <strong>{formatDate(raffle.drawAt)}</strong>
        </div>
      </div>
      <p>Cierre de venta: {formatDate(raffle.salesDeadline)}</p>

      {children}
      {!terminal && (
        <p className="detail-bottom-note">
          Apartado de 24 horas para enviar comprobante. Revisión manual; solo
          pagos aprobados participan. <a href="#faq">Preguntas frecuentes</a>.
        </p>
      )}
    </div>
  )
}
