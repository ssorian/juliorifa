import { LoadingIndicator } from '../../../components/LoadingIndicator'
import { auditLabel, auditReason } from '../lib/presentation'
import {
  usePurchaseDetail,
  usePurchaseWinner,
} from '../hooks/usePurchaseDetail'
import { PurchaseSummary } from './PurchaseSummary'
import { PurchaseNextStep } from './PurchaseNextStep'
import { ProofUpload } from './ProofUpload'
import { errorMessage } from '../../raffles/lib/presentation'
import type { PurchaseDTO } from '../types'
import { formatDate } from '../../../lib/utils/date'

export function PurchaseDetail({ userId, id }: { userId: string; id: string }) {
  const {
    query,
    audit,
    busy,
    message,
    flags,
    seconds,
    upload,
    copy,
    requestCancel,
    requestRefresh,
  } = usePurchaseDetail(userId, id)
  if (query.isPending) return <LoadingIndicator label="Cargando apartado…" />
  if (query.isError)
    return (
      <p role="alert">
        {errorMessage(query.error)}{' '}
        <button onClick={() => void query.refetch()}>Reintentar</button>
      </p>
    )
  const p = query.data
  return (
    <section className="purchase-detail">
      <a href="/mis-compras">‹ Mis apartados</a>
      <PurchaseSummary purchase={p} nextStep={<PurchaseNextStep purchase={p} seconds={seconds} uploadHref={flags?.upload ? '#comprobante' : undefined} />} />
      <Winner purchase={p} />
      {flags?.upload && <ProofUpload key={id} busy={busy} onSend={upload} />}
      {p.status === 'awaiting_proof' && (
        seconds === null ? (
          <LoadingIndicator label="Consultando plazo…" inline />
        ) : (
          <p role="status">
            {seconds === 0
              ? 'El plazo venció.'
              : `Tiempo restante: ${Math.floor(seconds / 3600)} h ${Math.floor((seconds % 3600) / 60)} min`}
          </p>
        )
      )}
      <div className="purchase-actions">
        <button
          className="button secondary"
          onClick={() => void copy(p.id, 'Referencia')}
        >
          Copiar referencia
        </button>
        {p.status === 'awaiting_proof' && p.paymentMethods == null && p.paymentInstructions && (
          <button
            className="button secondary"
            onClick={() => void copy(p.paymentInstructions!.account, 'Cuenta')}
          >
            Copiar cuenta
          </button>
        )}
        {p.status === 'awaiting_proof' && (
          <button
            className="button secondary"
            onClick={() =>
              void copy((p.totalCents / 100).toFixed(2), 'Importe')
            }
          >
            Copiar importe
          </button>
        )}
        <button
          disabled={busy}
          className="button secondary"
          onClick={requestRefresh}
        >
          Actualizar
        </button>
      </div>
      {flags?.cancel && (
        <button
          disabled={busy}
          className="button purchase-danger"
          onClick={requestCancel}
        >
          Cancelar apartado
        </button>
      )}
      {p.proofReceivedAt && (
        <a
          className="button secondary"
          href={`/api/media/proofs/${p.id}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Descargar comprobante privado
        </a>
      )}
      {message === 'Enviando comprobante…' || message === 'Copiando…' ? (
        <LoadingIndicator label={message} inline />
      ) : message && <p role="status">{message}</p>}
      <h3>Historial</h3>
      {audit.isPending && <LoadingIndicator label="Cargando historial…" />}
      {audit.isError && (
        <p role="alert">
          No pudimos consultar el historial.{' '}
          <button onClick={() => void audit.refetch()}>Reintentar</button>
        </p>
      )}
      <ol className="purchase-timeline">
        {audit.data?.map((event, i) => (
          <li key={i}>
            <strong>{auditLabel(event.type)}</strong>
            <time dateTime={event.createdAt}>
              {formatDate(event.createdAt)}
            </time>
            {auditReason(event.reason) && (
              <p>Motivo: {auditReason(event.reason)}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  )
}
function Winner({ purchase }: { purchase: PurchaseDTO }) {
  const draw = usePurchaseWinner(purchase)
  if (!draw) return null
  return (
    <p role="status">
      Este apartado contiene el boleto ganador {draw.winnerTicket}. Sorteo:{' '}
      {formatDate(draw.drawnAt)}.
    </p>
  )
}
