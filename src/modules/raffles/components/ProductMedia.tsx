import { formatDate } from '../../../lib/utils/date'
import type { PublicRaffleDTO } from '../types/public'

type ProductMediaProps = {
  raffle: Pick<PublicRaffleDTO, 'images' | 'title' | 'status' | 'salesDeadline'>
  salesLabel: string | null
  closed: boolean
}

export function ProductMedia({
  raffle,
  salesLabel,
  closed,
}: ProductMediaProps) {
  return (
    <div
      className={`detail-image${raffle.images[0] ? '' : ' detail-image-fallback'}`}
    >
      {raffle.images[0] ? (
        <img
          src={raffle.images[0].mediaUrl}
          alt={raffle.images[0].alt || raffle.title}
        />
      ) : (
        <p>Imagen no disponible</p>
      )}
      <span className="product-badge">
        {salesLabel ??
          (raffle.status === 'active' ? 'RIFA ACTIVA' : 'VENTA CERRADA')}
      </span>
      {salesLabel && (
        <div className="detail-sales-strip" role="status">
          <h2>{salesLabel}</h2>
          {closed && (
            <p>Fecha de cierre de venta: {formatDate(raffle.salesDeadline)}</p>
          )}
          <p>Ya no es posible comprar boletos.</p>
        </div>
      )}
    </div>
  )
}
