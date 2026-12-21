import { LoadingIndicator } from '../../../components/LoadingIndicator'
import { PurchaseDetail } from '../../purchases/components/PurchaseDetail'
import '../../purchases/react.css'
import { TicketSalesNotice } from './TicketSalesNotice'
import { useTicketSelection } from '../hooks/useTicketSelection'
import { money } from '../../../lib/utils/money'
import { errorMessage } from '../lib/presentation'
import type { PublicRaffleDTO } from '../types/public'

export function TicketSelection({ raffle }: { raffle: PublicRaffleDTO }) {
  const {
    cart,
    selected,
    setSelected,
    from,
    setFrom,
    inventory,
    suggestions,
    refreshAvailability,
    search,
    setSearch,
    result,
    setResult,
    quantity,
    setQuantity,
    busy,
    accessId,
    dialog,
    reservedId,
    paymentDialog,
    notice,
    open,
    pad,
    toggle,
    find,
    random,
    addRandom,
    review,
    confirm,
  } = useTicketSelection(raffle)
  return (
    <>
      <div id="comprar" className="ticket-panel">
        {notice ? (
          <TicketSalesNotice state={notice} />
        ) : (
          <>
            <div className="panel-heading">
              <h2>
                ELIGE TUS <em>BOLETOS.</em>
              </h2>
              <p>
                {money(raffle.priceCents)} MXN por boleto ·{' '}
                {pad(raffle.startNumber)}–
                {pad(raffle.startNumber + raffle.ticketCount - 1)}
              </p>
            </div>
            {cart.restoring && (
              <LoadingIndicator label="Revalidando selección…" />
            )}
            {inventory.isPending && (
              <LoadingIndicator label="Consultando inventario…" />
            )}
            {inventory.isError && (
              <p role="alert">
                {errorMessage(inventory.error)}{' '}
                <button
                  onClick={() =>
                    void refreshAvailability(() => inventory.refetch())
                  }
                >
                  Reintentar
                </button>
              </p>
            )}
            <div className="lucky-heading">
              <h3>Números sugeridos</h3>
              <button
                className="text-button"
                disabled={!open || busy || suggestions.isFetching}
                onClick={() =>
                  void refreshAvailability(() => suggestions.refresh())
                }
              >
                ↻ Otros números
              </button>
            </div>
            <p className="help-text">
              Toca los que te gusten. Todos los boletos tienen la misma
              probabilidad.
            </p>
            {suggestions.isPending && (
              <LoadingIndicator label="Consultando sugerencias…" />
            )}
            {suggestions.isError && (
              <p role="alert">
                {errorMessage(suggestions.error)}{' '}
                <button
                  onClick={() =>
                    void refreshAvailability(() => suggestions.refresh())
                  }
                >
                  Reintentar sugerencias
                </button>
              </p>
            )}
            <div className="lucky-grid" aria-label="Números sugeridos">
              {!suggestions.isError &&
                suggestions.data?.suggestions.map((n) => (
                  <button
                    type="button"
                    key={n}
                    className={`ticket-number ${selected.includes(n) ? 'selected' : ''}`}
                    disabled={!open || busy}
                    aria-pressed={selected.includes(n)}
                    onClick={() => toggle(n)}
                  >
                    {pad(n)}
                  </button>
                ))}
            </div>
            {suggestions.isSuccess && !suggestions.data.suggestions.length && (
              <p role="status">
                No hay sugerencias disponibles sin seleccionar.
              </p>
            )}
            <details className="inventory-details">
              <summary>Ver todos los números</summary>
              <h3>
                Del {pad(from)} al{' '}
                {pad(
                  Math.min(
                    from + 99,
                    raffle.startNumber + raffle.ticketCount - 1,
                  ),
                )}
              </h3>
              <p className="help-text">
                Solo los números disponibles se pueden elegir. No quedan
                reservados hasta confirmar.
              </p>
              <div className="lucky-grid">
                {inventory.data?.tickets.map((t) => (
                  <button
                    key={t.number}
                    className={`ticket-number ${selected.includes(t.number) ? 'selected' : ''}`}
                    disabled={!open || busy || t.state !== 'available'}
                    aria-pressed={selected.includes(t.number)}
                    onClick={() => toggle(t.number)}
                  >
                    {pad(t.number)}
                    {t.state !== 'available' && <small> No disponible</small>}
                  </button>
                ))}
              </div>
              {inventory.data &&
                !inventory.data.tickets.some(
                  (t) => t.state === 'available',
                ) && <p>No hay números disponibles en esta página.</p>}
              <div className="inventory-pager">
                <button
                  disabled={from === raffle.startNumber || busy}
                  onClick={() =>
                    setFrom(Math.max(raffle.startNumber, from - 100))
                  }
                >
                  Anterior
                </button>
                <button
                  disabled={
                    from + 100 >= raffle.startNumber + raffle.ticketCount ||
                    busy
                  }
                  onClick={() => setFrom(from + 100)}
                >
                  Siguiente
                </button>
                <button
                  onClick={() =>
                    void refreshAvailability(() => inventory.refetch())
                  }
                >
                  Actualizar inventario
                </button>
              </div>
            </details>
            <div className="pick-ways">
              <div className="pick-way">
                <form className="search-form" onSubmit={find}>
                  <label htmlFor="number">Busca tu número</label>
                  <div className="input-row">
                    <input
                      id="number"
                      inputMode="numeric"
                      autoComplete="off"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value)
                        setResult(null)
                      }}
                      placeholder={pad(raffle.startNumber)}
                    />
                    <button
                      className="button secondary"
                      disabled={!open || busy}
                    >
                      BUSCAR
                    </button>
                  </div>
                </form>
                {result !== null && (
                  <div className="search-result">
                    <strong>{pad(result)}</strong>
                    <button
                      disabled={busy || !open}
                      onClick={() => toggle(result)}
                    >
                      {selected.includes(result) ? 'Quitar' : 'Agregar'}
                    </button>
                  </div>
                )}
              </div>
              <form className="quantity-form" onSubmit={random}>
                <label htmlFor="quantity">Agrega varios al azar</label>
                <div className="input-row">
                  <input
                    id="quantity"
                    type="number"
                    min="1"
                    max="1000"
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                  />
                  <button className="button secondary" disabled={!open || busy}>
                    AGREGAR
                  </button>
                </div>
                <div className="quantity-presets">
                  {[10, 50, 100].map((n) => (
                    <button
                      type="button"
                      key={n}
                      aria-label={`Agregar ${n} boletos al azar`}
                      disabled={!open || busy}
                      onClick={() => void addRandom(n)}
                    >
                      +{n}
                    </button>
                  ))}
                </div>
              </form>
            </div>
            <div className="selection-heading">
              <h3>
                Tus boletos <span>{selected.length}</span>
              </h3>
              {selected.length > 0 && (
                <button
                  className="text-button"
                  onClick={() => setSelected([])}
                  disabled={busy || cart.restoring}
                >
                  Limpiar
                </button>
              )}
            </div>
            <div className="selected-react">
              {selected.length ? (
                selected.map((n) => (
                  <button
                    key={n}
                    disabled={busy}
                    onClick={() => toggle(n)}
                    aria-label={`Quitar ${pad(n)}`}
                  >
                    {pad(n)} <span aria-hidden="true">×</span>
                  </button>
                ))
              ) : (
                <p>Los números que elijas aparecerán aquí.</p>
              )}
            </div>
            <p className="help-text">
              Sin recargos ni cobro automático: primero apartas y después
              transfieres.
            </p>
            <div
              className={`selection-bar${selected.length || cart.message ? ' is-pinned' : ''}`}
            >
              <p role="status" className="search-feedback">
                {cart.message}
              </p>
              <div className="selection-summary">
                <div>
                  <span>
                    {selected.length
                      ? `ESTIMADO · ${selected.length} ${selected.length === 1 ? 'BOLETO' : 'BOLETOS'}`
                      : 'Elige al menos un boleto'}
                  </span>
                  <strong>
                    {money(selected.length * raffle.priceCents)} MXN
                  </strong>
                </div>
                <button
                  className="button primary"
                  disabled={!selected.length || !open || busy}
                  onClick={() => void review()}
                >
                  CONTINUAR
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      <dialog
        ref={dialog}
        className="react-dialog purchase-checkout"
        aria-labelledby="checkout-title"
      >
        <button
          className="button secondary checkout-close"
          onClick={() => dialog.current?.close()}
          disabled={busy}
        >
          Cerrar ×
        </button>
        {paymentDialog ? (
          <>
            <h2 id="checkout-title">Apartado confirmado</h2>
            <p>
              Transfiere el importe indicado y sube tu comprobante. El pago
              requiere confirmación manual.
            </p>
            <PurchaseDetail
              userId={paymentDialog.userId}
              id={paymentDialog.id}
            />
            <a
              className="button secondary"
              href={`/mis-compras?id=${reservedId}`}
            >
              Continuar en Mis apartados
            </a>
          </>
        ) : notice ? (
          <h2 id="checkout-title">
            {notice === 'closed'
              ? 'Esta rifa ha finalizado'
              : 'Boletos agotados'}
          </h2>
        ) : accessId ? (
          <>
            <h2 id="checkout-title">Ingresa para continuar</h2>
            <p>
              Tu selección se conserva por 30 minutos en este navegador, incluso
              en otra pestaña. Al volver se verificará; aún no hay apartado.
            </p>
            <a className="button primary" href={`/login?checkout=${accessId}`}>
              Iniciar sesión
            </a>
            <a
              className="button secondary"
              href={`/signin?checkout=${accessId}`}
            >
              Registrarme como cliente
            </a>
          </>
        ) : (
          <>
            <h2 id="checkout-title">Confirma tu apartado</h2>
            <div className="checkout-estimate">
              <h3>{raffle.title}</h3>
              <p>
                {selected.length} {selected.length === 1 ? 'boleto' : 'boletos'}{' '}
                · importe estimado
              </p>
              <strong>{money(selected.length * raffle.priceCents)} MXN</strong>
            </div>
            <p>
              Tendrás 24 horas para subir el comprobante de transferencia. Si
              llega a tiempo, tus boletos permanecen retenidos hasta la revisión
              manual. Solo el pago aprobado participa en el sorteo.
            </p>
            <button
              className="button primary"
              disabled={busy || !selected.length || !open}
              onClick={() => void confirm()}
            >
              {busy ? 'Apartando…' : 'CONFIRMAR APARTADO'}
            </button>
          </>
        )}
      </dialog>
    </>
  )
}
