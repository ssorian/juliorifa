import type { ReactNode } from 'react'

export function DashboardTopbar({
  tab,
  today,
  account,
}: {
  tab: string
  today: string
  account: ReactNode
}) {
  return (
    <header className="topbar">
      <p className="breadcrumb">
        Administración <span>/</span>
        <strong>{tab}</strong>
      </p>
      <div className="topbar-right">
        <span id="today-label">{today}</span>
        {account}
      </div>
    </header>
  )
}
