import { AdminIcon } from './AdminIcon'

export type DashboardTab =
  'Resumen' | 'Rifas' | 'Compras' | 'Ingresos' | 'Configuración'

export function DashboardSidebar({
  tabs,
  tab,
  onSelect,
}: {
  tabs: readonly DashboardTab[]
  tab: DashboardTab
  onSelect: (tab: DashboardTab) => void
}) {
  return (
    <aside className="sidebar">
      <a className="brand" href="/">
        <span className="brand-mark">C</span>
        <span>
          CHUYX<small>CONTROL CENTER</small>
        </span>
      </a>
      <div className="workspace-label">
        <span>ADMINISTRACIÓN</span>
        <span className="tiny-pill">V.01</span>
      </div>
      <nav>
        {tabs.map((t, i) => (
          <a
            key={t}
            href={'#' + t.toLowerCase()}
            className={tab === t ? 'active' : ''}
            aria-current={tab === t ? 'page' : undefined}
            onClick={() => onSelect(t)}
          >
            <AdminIcon
              name={(['grid', 'ticket', 'cart', 'chart', 'grid'] as const)[i]}
            />
            {t}
          </a>
        ))}
      </nav>
      <div className="sidebar-note">
        <p className="small-eyebrow">// TU OPERACIÓN</p>
        <p>
          Cada número cuenta.
          <br />
          Ten el control de cada rifa.
        </p>
        <span className="sidebar-decoration">CHUYX</span>
      </div>
      <a className="store-link" href="/">
        <AdminIcon name="external" /> Ver sitio de rifas
      </a>
    </aside>
  )
}
