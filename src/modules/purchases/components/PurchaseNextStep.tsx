import type { PurchaseDTO } from '../types'
import { money } from '../../../lib/utils/money'
import { formatDate } from '../../../lib/utils/date'
import { statusLabel } from '../lib/presentation'

export function PurchaseNextStep({ purchase: p, seconds, uploadHref }: {
  purchase: PurchaseDTO
  seconds: number | null
  /** Anchor of the upload form; shown only while a transfer is expected. */
  uploadHref?: string
}) {
  let title: string
  let message: string
  let action: string | undefined
  if (p.status === 'awaiting_proof') {
    if (seconds === null) {
      title = 'Consultando plazo…'
      message = 'Espera a que se consulte el plazo antes de realizar el pago.'
    } else if (seconds <= 0) {
      title = 'Plazo vencido'
      message = 'No realices una nueva transferencia. Actualiza el apartado para consultar su estado.'
    } else if (p.paymentMethods != null ? p.paymentMethods.length === 0 : !p.paymentInstructions) {
      title = 'Contacta al organizador'
      message = 'Este apartado no tiene instrucciones bancarias guardadas. Solicita indicaciones antes de transferir; el plazo del apartado sigue vigente.'
    } else {
      title = 'Transfiere y sube tu comprobante'
      message = `Transfiere ${money(p.totalCents)} MXN usando las instrucciones guardadas y sube tu comprobante antes del ${formatDate(p.expiresAt)}. Subirlo no confirma el pago: requiere revisión manual.`
      action = uploadHref
    }
  } else if (p.status === 'reviewing') {
    title = 'Esperando revisión'
    message = 'Tu comprobante está pendiente de revisión manual. Subirlo no confirma el pago. No necesitas volver a transferir ni subir otro archivo; consulta aquí el resultado de la revisión.'
  } else if (p.status === 'paid') {
    title = 'Pago confirmado'
    message = 'Tus boletos están confirmados para participar. Puedes consultar su detalle y conservar tu referencia.'
  } else {
    title = statusLabel(p.status)
    message = 'Estos boletos no participan. Consulta el historial para conocer el estado de tu apartado.'
  }
  return (
    <section className="purchase-next-step" aria-label="Siguiente paso">
      <h3>{title}</h3>
      <p>{message}</p>
      {action && (
        <a className="button primary purchase-next-step__action" href={action}>
          Subir comprobante
        </a>
      )}
    </section>
  )
}
