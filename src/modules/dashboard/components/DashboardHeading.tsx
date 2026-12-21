import { AdminIcon } from './AdminIcon'
import type { DashboardTab } from './DashboardSidebar'

export function DashboardHeading({
  tab,
  onCreate,
}: {
  tab: DashboardTab
  onCreate: () => void
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="small-eyebrow">// CHUYX ADMIN</p>
        <h1>
          {
            {
              Resumen: 'Resumen de operación',
              Rifas: 'Tus rifas',
              Compras: 'Compras y participantes',
              Ingresos: 'Ingresos y resultados',
              Configuración: 'Métodos de pago',
            }[tab]
          }
        </h1>
        <p>
          {
            {
              Resumen: 'Tus rifas, compras e ingresos en un mismo lugar.',
              Rifas:
                'Crea premios, configura boletos y controla la disponibilidad.',
              Compras:
                'Consulta los compradores, sus números y la confirmación de pago.',
              Ingresos: 'Lo cobrado, lo pendiente y el costo de cada premio.',
              Configuración: 'Destinos bancarios para apartados nuevos.',
            }[tab]
          }
        </p>
      </div>
      {['Resumen', 'Rifas'].includes(tab) && (
        <button className="button primary" onClick={onCreate}>
          <AdminIcon name="plus" />
          Crear rifa
        </button>
      )}
    </div>
  )
}
