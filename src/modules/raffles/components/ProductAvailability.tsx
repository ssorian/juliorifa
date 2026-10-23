import { LoadingIndicator } from '../../../components/LoadingIndicator'
import type { PublicRaffleDTO } from '../types/public'

type ProductAvailabilityProps = {
  pending: boolean
  failed: boolean
  error: string | null
  onRetry: () => void
  ticketCount: number
  metrics: { available: number; sold: number; percentage: number } | null
  features: PublicRaffleDTO['features']
}

export function ProductAvailability({
  pending,
  failed,
  error,
  onRetry,
  ticketCount,
  metrics,
  features,
}: ProductAvailabilityProps) {
  return (
    <>
      <div
        className="product-availability"
        aria-label="Disponibilidad de boletos"
      >
        {pending && <LoadingIndicator label="Consultando disponibilidad…" />}
        {failed ? (
          <p role="alert">
            {error} <button onClick={onRetry}>Reintentar disponibilidad</button>
          </p>
        ) : (
          metrics && (
            <>
              <div className="availability-labels">
                <span>
                  {metrics.available.toLocaleString('es-MX')} boletos
                  disponibles
                </span>
                <span>{metrics.percentage}% vendidos</span>
              </div>
              <progress
                max={ticketCount}
                value={metrics.sold}
                aria-label="Boletos pagados"
              />
              <p className="help-text">
                Solo los pagos confirmados cuentan como vendidos. Los apartados
                y bloqueados no están disponibles.
              </p>
            </>
          )
        )}
      </div>
      <h3>CONOCE EL PREMIO</h3>
      <dl className="spec-grid">
        {features.map((f, i) => (
          <div key={i}>
            <dt>{f.title}</dt>
            <dd>{f.description}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
