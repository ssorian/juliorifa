import { useInventoryDialog } from '../hooks/useInventoryDialog'
import { labels } from '../lib/admin'
import { Feedback, ActionFeedback } from './Feedback'
import { AdminDialog } from './AdminDialog'
import type { AdminRaffle } from './RaffleEditor'

export function InventoryDialog({
  raffle,
  onClose,
}: {
  raffle: AdminRaffle
  onClose: () => void
}) {
  const {
    from,
    search,
    setSearch,
    selection,
    receipt,
    query,
    action,
    immutable,
    bulk,
    csv,
    searchPage,
    selectTicket,
    previousPage,
    nextPage,
    changeSelection,
    refresh,
  } = useInventoryDialog(raffle)
  return (
    <AdminDialog label="Inventario" onClose={onClose} busy={action.busy}>
      <header>
        <h2>Inventario: {raffle.title}</h2>
        <button disabled={action.busy} onClick={onClose}>
          Cerrar
        </button>
      </header>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void searchPage()
        }}
      >
        <label>
          Buscar número (incluye 0)
          <input value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <button>Buscar</button>
      </form>
      <Feedback pending={query.isPending} error={query.error} />
      <div className="ticket-grid">
        {query.data?.tickets.map((t) => (
          <button
            key={t.number}
            disabled={
              immutable ||
              action.busy ||
              !['available', 'blocked'].includes(t.state)
            }
            title={labels[t.state]}
            onClick={() => selectTicket(t.number)}
          >
            {String(t.number).padStart(
              String(raffle.startNumber + raffle.ticketCount - 1).length,
              '0',
            )}{' '}
            · {labels[t.state]}
          </button>
        ))}
      </div>
      <div className="pagination">
        <button disabled={from <= raffle.startNumber} onClick={previousPage}>
          Anterior
        </button>
        <button
          disabled={from + 100 >= raffle.startNumber + raffle.ticketCount}
          onClick={nextPage}
        >
          Siguiente
        </button>
      </div>
      <label>
        Números o rangos, sin duplicados; máximo 1000
        <textarea
          disabled={immutable || action.busy}
          placeholder="0,2-10"
          value={selection}
          onChange={(e) => changeSelection(e.target.value)}
        />
      </label>
      <p>
        El servidor rechaza atómicamente toda selección que incluya vendidos,
        reservados o en revisión.
      </p>
      <button
        disabled={immutable || action.busy || !selection}
        onClick={() => void bulk(true)}
      >
        Bloquear
      </button>
      <button
        disabled={immutable || action.busy || !selection}
        onClick={() => void bulk(false)}
      >
        Desbloquear
      </button>
      <button disabled={action.busy} onClick={() => void csv()}>
        Descargar CSV real
      </button>
      <button disabled={action.busy} onClick={refresh}>
        Actualizar y limpiar selección
      </button>
      <p role="status">{receipt}</p>
      <ActionFeedback {...action} />
    </AdminDialog>
  )
}
