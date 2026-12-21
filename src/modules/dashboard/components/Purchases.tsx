import { useState } from 'react'
import { adminPurchases } from '../../purchases/server'
import { useAdminQuery } from '../hooks/useAdmin'
import { PurchaseTableView } from './PurchaseTableView'
import { PurchaseDialog } from './PurchaseDialog'

export { PurchaseDialog } from './PurchaseDialog'

export function OrdersTable() {
  const [page, setPage] = useState(0),
    [search, setSearch] = useState(''),
    [status, setStatus] = useState('all'),
    [raffleId, setRaffle] = useState(''),
    [sort, setSort] = useState<'newest' | 'review_oldest'>('newest'),
    [selected, setSelected] = useState<string | null>(null)
  const query = useAdminQuery(
    'purchases',
    JSON.stringify([page, search, status, raffleId, sort]),
    () =>
      adminPurchases({
        data: {
          offset: page * 8,
          limit: 8,
          sort,
          search,
          status: status as 'all',
          raffleId: raffleId || undefined,
        },
      }),
  )
  return (
    <>
      <PurchaseTableView
        page={page}
        search={search}
        status={status}
        raffleId={raffleId}
        sort={sort}
        onSortChange={(value) => {
          setSort(value)
          setPage(0)
        }}
        orders={query.data}
        pending={query.isPending}
        error={query.error}
        setPage={setPage}
        onSearchChange={(value) => {
          setSearch(value)
          setPage(0)
        }}
        onStatusChange={(value) => {
          setStatus(value)
          setPage(0)
        }}
        onRaffleChange={(id) => {
          setRaffle(id)
          setPage(0)
        }}
        onSelect={setSelected}
      />
      {selected && (
        <PurchaseDialog
          key={selected}
          id={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  )
}
