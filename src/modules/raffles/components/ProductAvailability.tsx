import { LoadingIndicator } from '../../../components/LoadingIndicator'

type ProductAvailabilityProps = {
  pending: boolean
  failed: boolean
  error: string | null
  onRetry: () => void
  ticketCount: number
  metrics: { available: number; sold: number; percentage: number } | null
}

export function ProductAvailability({
  pending,
  failed,
  error,
  onRetry,
  ticketCount,
  metrics,
}: ProductAvailabilityProps) {
  return (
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
                {metrics.available.toLocaleString('es-MX')} boletos disponibles
              </span>
              <span>{metrics.percentage}% vendidos</span>
            </div>
            <progress
              max={ticketCount}
              value={metrics.sold}
              aria-label="Boletos pagados"
            />
            <p className="help-text">
              Solo cuentan como vendidos los pagos confirmados.
            </p>
          </>
        )
      )}
    </div>
  )
}
