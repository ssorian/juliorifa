import { useState, useEffect } from 'react'
import { adminFinancialMetrics } from '../services/backend'
import {
  adminRaffles,
  adminDraw,
  executeDraw,
  archiveRaffle,
} from '../../raffles/services/server'
import { useAdminQuery, useAdminAction } from '../hooks/useAdmin'
import { canConfirmManualDraw } from '../lib/manual-draw'
import { Feedback, ActionFeedback } from './Feedback'
import { RaffleEditor } from './RaffleEditor'
import { InventoryDialog } from './InventoryDialog'
import { AdminDialog } from './AdminDialog'
import { AdminIcon } from './AdminIcon'
import { RaffleTableView } from './RaffleTableView'
import type { AdminRaffle } from './RaffleEditor'

export function RafflesTable() {
  const [page, setPage] = useState(0),
    [search, setSearch] = useState(''),
    [status, setStatus] = useState('all')
  const [editing, setEditing] = useState<AdminRaffle | null | undefined>(),
    [inventory, setInventory] = useState<AdminRaffle | null>(null),
    [drawing, setDrawing] = useState<AdminRaffle | null>(null)
  const query = useAdminQuery(
    'raffles',
    JSON.stringify([page, search, status]),
    () =>
      adminRaffles({
        data: { offset: page * 20, limit: 20, search, status: status as 'all' },
      }),
  )
  const archiveAction = useAdminAction()
  const metrics = useAdminQuery('finance', '', () =>
    adminFinancialMetrics({ data: {} }),
  )
  return (
    <>
      <RaffleTableView
        raffles={query.data}
        pending={query.isPending}
        error={query.error}
        metrics={metrics.data}
        metricsError={metrics.error}
        archiveBusy={archiveAction.busy}
        archiveFeedback={archiveAction}
        page={page}
        search={search}
        status={status}
        setPage={setPage}
        onSearch={(value) => {
          setSearch(value)
          setPage(0)
        }}
        onStatus={(value) => {
          setStatus(value)
          setPage(0)
        }}
        onEdit={setEditing}
        onInventory={setInventory}
        onDraw={setDrawing}
        onArchive={(r) => {
          if (
            window.confirm(
              r.archiveWithoutDraw
                ? `¿Retirar ${r.title} del catálogo sin sorteo? El servidor verificará que esté totalmente vacía o que ambas fechas hayan pasado sin pagos ni pendientes. No se generará ganador; se conservará el historial.`
                : `¿Retirar ${r.title} del catálogo? Se conservarán compras, historial y resultado del sorteo.`,
            )
          )
            void archiveAction.run(
              () => archiveRaffle({ data: { id: r.id } }),
              'Rifa retirada del catálogo. Historial conservado.',
            )
        }}
      />
      {editing !== undefined && (
        <RaffleEditor
          key={editing?.id ?? 'new'}
          raffle={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {inventory && (
        <InventoryDialog
          raffle={inventory}
          onClose={() => setInventory(null)}
        />
      )}
      {drawing && (
        <DrawDialog raffle={drawing} onClose={() => setDrawing(null)} />
      )}
    </>
  )
}
function drawDate(value: string) {
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function DrawDialog({
  raffle,
  onClose,
}: {
  raffle: AdminRaffle
  onClose: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const [due, setDue] = useState(false)
  useEffect(() => {
    const check = () =>
      setDue(
        Date.now() >= Date.parse(raffle.drawAt) &&
          Date.now() >= Date.parse(raffle.salesDeadline),
      )
    check()
    const timer = window.setInterval(check, 15000)
    return () => window.clearInterval(timer)
  }, [raffle.drawAt, raffle.salesDeadline])
  const readiness = useAdminQuery('finance', raffle.id, () =>
    adminFinancialMetrics({ data: { raffleId: raffle.id } }),
  )
  const result = useAdminQuery('draw', raffle.id, () =>
      adminDraw({ data: { id: raffle.id } }),
    ),
    action = useAdminAction()
  const checkingRequirements = result.isFetching || readiness.isFetching
  const canConfirm = canConfirmManualDraw({
    status: raffle.status,
    due,
    busy: action.busy || checkingRequirements,
    result: result.isError ? undefined : result.data,
    readiness: readiness.isError ? undefined : readiness.data,
  })
  return (
    <AdminDialog
      label="Sorteo"
      className="draw-dialog"
      onClose={onClose}
      busy={action.busy}
    >
      <header className="dialog-header">
        <div>
          <span className="small-eyebrow">SORTEO MANUAL</span>
          <h2>{raffle.title}</h2>
        </div>
        <button
          className="icon-button"
          aria-label="Cerrar"
          disabled={action.busy}
          onClick={onClose}
        >
          <AdminIcon name="close" />
        </button>
      </header>
      <dl className="draw-facts">
        <div>
          <dt>
            <AdminIcon name="clock" /> Cierre de ventas · CDMX
          </dt>
          <dd>{drawDate(raffle.salesDeadline)}</dd>
        </div>
        <div>
          <dt>
            <AdminIcon name="clock" /> Fecha del sorteo · CDMX
          </dt>
          <dd>{drawDate(raffle.drawAt)}</dd>
        </div>
        <div>
          <dt>
            <AdminIcon name="ticket" /> Boletos pagados
          </dt>
          <dd>
            {readiness.data?.paidTickets.toLocaleString('es-MX') ?? '—'}{' '}
            <small>participan en el sorteo</small>
          </dd>
        </div>
      </dl>
      <Feedback pending={result.isPending} error={result.error} />
      {result.data && (
        <>
          <section className="draw-winner">
            <span className="small-eyebrow">RESULTADO REGISTRADO</span>
            <h3>Boleto ganador · {result.data.winnerTicket}</h3>
            <p>
              {drawDate(result.data.drawnAt)} ·{' '}
              {result.data.candidateCount ?? '—'} boletos participantes
            </p>
            <h4>Contacto del ganador (privado)</h4>
            {'winnerContact' in result.data && result.data.winnerContact ? (
              <p>
                {result.data.winnerContact.name} ·{' '}
                {result.data.winnerContact.phone}{' '}
                <a
                  href={result.data.winnerContact.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  referrerPolicy="no-referrer"
                >
                  Abrir WhatsApp manualmente
                </a>
              </p>
            ) : (
              <p>Contacto no disponible (cuenta antigua).</p>
            )}
            <p>No se envían mensajes automáticamente.</p>
          </section>
          <details className="draw-audit">
            <summary>Ver auditoría del sorteo</summary>
            <dl>
              {Object.entries(result.data)
                .filter(([key]) => key !== 'winnerContact')
                .map(([key, value]) => (
                  <div key={key}>
                    <dt>{key}</dt>
                    <dd>{String(value)}</dd>
                  </div>
                ))}
            </dl>
          </details>
        </>
      )}
      <Feedback error={readiness.error} pending={readiness.isPending} />
      {!result.data && (
        <section
          className="draw-readiness"
          aria-label="Disponibilidad del sorteo"
        >
          <h3>
            {checkingRequirements
              ? 'Verificando requisitos'
              : canConfirm
                ? 'Listo para confirmar'
                : 'Sorteo no disponible'}
          </h3>
          {['draft', 'archived'].includes(raffle.status) && (
            <p role="alert">
              {raffle.status === 'archived'
                ? 'Esta rifa está archivada.'
                : 'Esta rifa es un borrador.'}{' '}
              No admite sorteo.
            </p>
          )}
          {!due && (
            <p>
              El cierre o la fecha de sorteo aún no se cumplen. El servidor
              vuelve a verificar su reloj al confirmar.
            </p>
          )}
          {readiness.data &&
            (readiness.data.stock.reserved > 0 ||
              readiness.data.stock.reviewing > 0) && (
              <p>
                Hay boletos reservados o en revisión. Resuelve las compras
                pendientes antes del sorteo.
              </p>
            )}
          {readiness.data?.paidTickets === 0 && (
            <p role="alert">
              Sin boletos pagados. No hay participantes elegibles ni se puede
              generar un ganador.
            </p>
          )}
          {canConfirm && (
            <p>
              Fechas cumplidas y sin compras pendientes. El servidor vuelve a
              validar antes de elegir al ganador.
            </p>
          )}
        </section>
      )}
      {!result.data && (
        <p className="draw-warning">
          Selección aleatoria, solo entre boletos pagados. Confirmar es
          irreversible; los reintentos conservan el resultado original.
        </p>
      )}
      <ActionFeedback {...action} />
      <footer className="draw-footer">
        {result.data === null &&
          !['draft', 'archived'].includes(raffle.status) &&
          (confirming ? (
            <div className="draw-confirmation">
              <p>¿Confirmar el sorteo irreversible de {raffle.title}?</p>
              <button
                className="button primary"
                disabled={!canConfirm}
                onClick={() => {
                  void action
                    .run(
                      () => executeDraw({ data: { id: raffle.id } }),
                      'Ganador registrado. Resultado y auditoría conservados.',
                    )
                    .then(() => setConfirming(false))
                }}
              >
                Confirmar sorteo irreversible
              </button>
              <button
                className="button ghost"
                disabled={action.busy}
                onClick={() => setConfirming(false)}
              >
                Cancelar sorteo
              </button>
            </div>
          ) : (
            <button
              className="button primary"
              disabled={!canConfirm}
              onClick={() => setConfirming(true)}
            >
              <AdminIcon name="ticket" />
              Realizar sorteo
            </button>
          ))}
        <button
          className="button ghost"
          disabled={action.busy || result.isFetching || readiness.isFetching}
          onClick={() => {
            void result.refetch()
            void readiness.refetch()
          }}
        >
          Actualizar resultado
        </button>
        {!confirming && (
          <button
            className="text-button"
            disabled={action.busy}
            onClick={onClose}
          >
            Cancelar
          </button>
        )}
      </footer>
    </AdminDialog>
  )
}
