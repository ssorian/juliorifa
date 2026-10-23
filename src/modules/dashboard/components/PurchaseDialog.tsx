import { LoadingIndicator } from '../../../components/LoadingIndicator'
import { useAdminQuery } from '../hooks/useAdmin'
import { useAdminPurchaseDialog } from '../hooks/useAdminPurchaseDialog'
import { canReview } from '../lib/admin'
import { Feedback, ActionFeedback } from './Feedback'
import { AdminDialog } from './AdminDialog'
import { PurchaseFacts } from './PurchaseFacts'
import { adminRaffle } from '../../raffles/services/server'
import {
  purchaseDate,
  purchaseEvent,
  purchaseReason,
} from '../lib/purchase-presentation'
import { AdminIcon } from './AdminIcon'
import { ProofPreview } from './ProofPreview'

function PurchaseRaffleTitle({ raffleId }: { raffleId: string }) {
  const raffle = useAdminQuery('raffle', raffleId, () =>
    adminRaffle({ data: { id: raffleId } }),
  )
  return (
    <p className="purchase-raffle">
      {raffle.isPending
        ? <LoadingIndicator label="Cargando rifa…" inline />
        : raffle.error
          ? 'Nombre de rifa no disponible'
          : (raffle.data?.title ?? 'Rifa no disponible')}
    </p>
  )
}

export function PurchaseDialog({
  id,
  onClose,
}: {
  id: string
  onClose: () => void
}) {
  const {
    query,
    audit,
    action,
    reason,
    setReason,
    order,
    review,
    cancel,
    refresh,
  } = useAdminPurchaseDialog(id)
  return (
    <AdminDialog
      label="Detalle de compra"
      className="purchase-dialog"
      onClose={onClose}
      busy={action.busy}
    >
      <header className="dialog-header">
        <div>
          <p className="small-eyebrow">DETALLE DE COMPRA</p>
          <h2>Compra {id.slice(0, 8)}</h2>
        </div>
        <button
          className="icon-button"
          aria-label="Cerrar compra"
          disabled={action.busy}
          onClick={onClose}
        >
          <AdminIcon name="close" />
        </button>
      </header>
      <div className="purchase-body">
        <Feedback pending={query.isPending} error={query.error} />
        {order && (
          <>
            <PurchaseRaffleTitle raffleId={order.raffleId} />
            <PurchaseFacts order={order}>
              {order.proofVerified ? (
                <ProofPreview key={id} id={id} />
              ) : (
                <p className="section-note">
                  Sin comprobante verificado disponible.
                </p>
              )}
            </PurchaseFacts>
            {(order.status === 'awaiting_proof' ||
              (canReview(order) && order.proofVerified)) && (
              <label>
                Motivo obligatorio
                <textarea
                  maxLength={2000}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
            )}
          </>
        )}
        <details className="purchase-section">
          <summary>Historial de la compra</summary>
          <Feedback
            pending={audit.isPending}
            error={audit.error}
            empty={audit.data?.length === 0}
          />
          <ol className="purchase-timeline">
            {audit.data?.map((event, i) => (
              <li key={i}>
                <strong>{purchaseEvent(event.type)}</strong>
                <small>{purchaseDate(event.createdAt)} · CDMX</small>
                <p>{purchaseReason(event.reason)}</p>
              </li>
            ))}
          </ol>
        </details>
        <ActionFeedback {...action} />
      </div>
      <footer className="purchase-footer">
        {query.isFetching && order && (
          <LoadingIndicator label="Verificando compra" inline />
        )}
        {order?.status === 'awaiting_proof' && (
          <>
            <button
              className="button secondary"
              disabled={action.busy || query.isFetching || !reason.trim()}
              onClick={() => cancel(order)}
            >
              Cancelar reserva y liberar boletos
            </button>
          </>
        )}
        {order && canReview(order) && order.proofVerified && (
          <>
            <button
              className="button primary"
              disabled={action.busy || query.isFetching || !reason.trim()}
              onClick={() => void review('approve')}
            >
              Confirmar pago
            </button>
            <button
              disabled={action.busy || query.isFetching || !reason.trim()}
              className="button secondary"
              onClick={() => void review('reject')}
            >
              Cancelar compra y liberar boletos
            </button>
          </>
        )}
        <button
          className="button ghost"
          disabled={action.busy}
          onClick={refresh}
        >
          Actualizar
        </button>
        <button
          className="button secondary"
          disabled={action.busy}
          onClick={onClose}
        >
          Cerrar
        </button>
      </footer>
    </AdminDialog>
  )
}
