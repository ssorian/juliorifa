import { TicketSelection } from './TicketSelection'
import { ProductMedia } from './ProductMedia'
import { ProductPrize } from './ProductPrize'
import { ProductSummary } from './ProductSummary'
import { ProductAvailability } from './ProductAvailability'
import { useRaffleAvailability } from '../hooks/useRaffleAvailability'
import { salesState } from '../lib/sales-state'
import { soldPercentage } from '../lib/availability'
import { errorMessage } from '../lib/presentation'
import type { PublicRaffleDTO } from '../types/public'

export function ProductDetail({ raffle }: { raffle: PublicRaffleDTO }) {
  const availability = useRaffleAvailability(raffle.id)
  const terminal = salesState(availability)
  const salesLabel =
    terminal === 'closed'
      ? 'RIFA CONCLUIDA'
      : terminal === 'sold-out'
        ? 'BOLETOS AGOTADOS'
        : null
  const metrics =
    !availability.isError && availability.data
      ? {
          available: availability.data.available,
          sold: availability.data.sold,
          percentage: soldPercentage(availability.data),
        }
      : null
  return (
    <section className="product-main">
      <a className="back-link" href="#productos">
        ‹ VOLVER A LAS RIFAS
      </a>
      <div className="product-layout">
        <div className="product-detail">
          <ProductMedia
            raffle={raffle}
            salesLabel={salesLabel}
            closed={terminal === 'closed'}
          />
          <ProductSummary raffle={raffle}>
            <ProductAvailability
              pending={availability.isPending}
              failed={availability.isError}
              error={
                availability.isError ? errorMessage(availability.error) : null
              }
              onRetry={() => void availability.refetch()}
              ticketCount={raffle.ticketCount}
              metrics={metrics}
            />
          </ProductSummary>
          <ProductPrize
            features={raffle.features}
            terminal={terminal !== null}
          />
        </div>
        <TicketSelection key={raffle.id} raffle={raffle} />
      </div>
    </section>
  )
}
