import { methodLabels } from './domain'
import type { ConfiguredMethod } from './domain'

export function PaymentMethodList({
  methods,
  busy,
  onEdit,
  onActivate,
}: {
  methods: ConfiguredMethod[]
  busy: boolean
  onEdit: (method: ConfiguredMethod) => void
  onActivate: (method: ConfiguredMethod) => void
}) {
  return (
    <>
      {methods.length === 0 && (
        <p>
          Aún no hay destinos registrados. Puede usarse la configuración
          bancaria legacy del servidor.
        </p>
      )}
      {methods.length > 0 && !methods.some((row) => row.active) && (
        <p>
          No hay destinos activos. Los apartados nuevos no tendrán
          instrucciones; no se recuperan cuentas legacy.
        </p>
      )}
      <ul className="payment-method-list">
        {methods.map((row) => (
          <li key={row.id}>
            <h3>
              {methodLabels[row.type]} · {row.bank}
            </h3>
            <p>
              {row.beneficiary} · <code>{row.number}</code>
            </p>
            {row.instructions && <p>{row.instructions}</p>}
            <p>{row.active ? 'Activo' : 'Inactivo'}</p>
            <button
              className="button"
              disabled={busy}
              onClick={() => onEdit(row)}
            >
              Editar
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={() => onActivate(row)}
            >
              {row.active ? 'Desactivar' : 'Activar'}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
