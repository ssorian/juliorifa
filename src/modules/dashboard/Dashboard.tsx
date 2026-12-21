import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { authClient } from '../../lib/auth-client'
import { currentUser } from '../auth/services/session'
import BetterAuthHeader from '../../integrations/better-auth/header-user'
import { AdminIdentity } from './hooks/useAdmin'
import { canRenderAdmin } from './lib/admin'
import { Overview } from './components/Overview'
import { RafflesTable } from './components/RafflesTable'
import { OrdersTable } from './components/Purchases'
import { Income } from './components/Income'
import { Feedback } from './components/Feedback'
import { DashboardSidebar } from './components/DashboardSidebar'
import { DashboardTopbar } from './components/DashboardTopbar'
import { DashboardHeading } from './components/DashboardHeading'
import { RaffleEditor } from './components/RaffleEditor'
import { PaymentMethods } from '../settings/PaymentMethods'
import './design.css'
import './react.css'

const tabs = ['Resumen', 'Rifas', 'Compras', 'Ingresos', 'Configuración'] as const
export function Dashboard() {
  const { data: session, isPending } = authClient.useSession()
  const identity = session?.user.id ?? null
  const client = useQueryClient(),
    router = useRouter()
  const user = useQuery({
    queryKey: ['current-user', identity],
    queryFn: () => currentUser(),
    enabled: !isPending,
    retry: false,
    staleTime: 0,
    refetchInterval: 15000,
  })
  const allowed =
    !isPending && canRenderAdmin(user.data, identity) && !user.isError
  useEffect(() => {
    if (!allowed) {
      void client.cancelQueries({ queryKey: ['private-admin'] })
      client.removeQueries({ queryKey: ['private-admin'] })
      if (!isPending && !user.isPending) void router.invalidate()
    }
  }, [allowed, isPending, user.isPending, client, router])
  if (!allowed)
    return (
      <div className="nova-admin">
        <main>
          <Feedback pending={isPending || user.isPending} error={user.error} />
          <p>
            El contenido administrativo requiere una sesión actual de
            administrador verificada en servidor.
          </p>
          <a href="/">Volver al sitio</a>
        </main>
      </div>
    )
  return (
    <AdminIdentity.Provider value={identity!}>
      <Workspace key={identity} />
    </AdminIdentity.Provider>
  )
}
function Workspace() {
  const [creating, setCreating] = useState(false)
  const [tab, setTab] = useState<(typeof tabs)[number]>('Resumen')
  useEffect(() => {
    function route() {
      const hash = decodeURI(window.location.hash.slice(1))
      setTab(tabs.find((t) => t.toLowerCase() === hash) ?? 'Resumen')
    }
    route()
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange', route)
  }, [])
  return (
    <div className="nova-admin">
      <a className="skip-link" href="#admin-main">
        Ir al contenido
      </a>
      <DashboardSidebar tabs={tabs} tab={tab} onSelect={setTab} />
      <div className="admin-workspace">
        <DashboardTopbar
          tab={tab}
          today={new Intl.DateTimeFormat('es-MX', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            timeZone: 'America/Mexico_City',
          }).format(new Date())}
          account={<BetterAuthHeader />}
        />
        <main id="admin-main">
          <DashboardHeading tab={tab} onCreate={() => setCreating(true)} />
          {tab === 'Resumen' && <Overview />}
          {tab === 'Rifas' && <RafflesTable />}
          {tab === 'Compras' && <OrdersTable />}
          {tab === 'Ingresos' && <Income />}
          {tab === 'Configuración' && <PaymentMethods />}
          {creating && (
            <RaffleEditor raffle={null} onClose={() => setCreating(false)} />
          )}
        </main>
        <footer className="admin-footer">
          <span>CHUYX ADMIN /// CONTROL CENTER</span>
          <span>Servidor como única autoridad</span>
        </footer>
      </div>
    </div>
  )
}
