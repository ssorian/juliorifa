import { useState } from 'react'
import {
  adminInventory,
  blockTickets,
  unblockTickets,
  exportInventory,
} from '../../raffles/services/server'
import { useAdminQuery, useAdminAction } from './useAdmin'
import { parseSelection } from '../lib/admin'
import { downloadInventoryCsv } from '../lib/download-inventory-csv'
import type { AdminRaffle } from '../components/RaffleEditor'

export function useInventoryDialog(raffle: AdminRaffle) {
  const [from, setFrom] = useState(raffle.startNumber),
    [search, setSearch] = useState(String(raffle.startNumber)),
    [selection, setSelection] = useState('')
  const [receipt, setReceipt] = useState('')
  const query = useAdminQuery('inventory', `${raffle.id}:${from}`, () =>
      adminInventory({ data: { id: raffle.id, from, limit: 100 } }),
    ),
    action = useAdminAction()
  const immutable = ['drawn', 'archived'].includes(raffle.status)
  async function bulk(blocked: boolean) {
    await action.run(async () => {
      const tickets = parseSelection(
        selection,
        raffle.startNumber,
        raffle.ticketCount,
      )
      const result = await (blocked ? blockTickets : unblockTickets)({
        data: { raffleId: raffle.id, tickets },
      })
      setSelection('')
      setReceipt(`${tickets.length} números actualizados por servidor`)
      return result
    }, 'Inventario actualizado.')
  }
  async function csv() {
    await action.run(async () => {
      const text = await exportInventory({ data: { id: raffle.id } })
      downloadInventoryCsv(text, raffle.id)
      setReceipt(
        `${text.trim().split('\n').length - 1} filas exportadas sin datos personales.`,
      )
      return true
    }, 'CSV generado desde la base de datos.')
  }
  function searchPage() {
    return action.run(async () => {
      const n = parseSelection(search, raffle.startNumber, raffle.ticketCount)
      if (n.length !== 1) throw new Error('Busca un único número inicial.')
      setFrom(n[0])
      setSelection('')
      setReceipt('')
      return true
    }, 'Página actualizada.')
  }
  function selectTicket(number: number) {
    setSelection((old) => (old ? `${old},${number}` : String(number)))
  }
  function previousPage() {
    setFrom(Math.max(raffle.startNumber, from - 100))
    setSelection('')
    setReceipt('')
  }
  function nextPage() {
    setFrom(from + 100)
    setSelection('')
    setReceipt('')
  }
  function changeSelection(value: string) {
    setSelection(value)
    setReceipt('')
  }
  function refresh() {
    setSelection('')
    setReceipt('')
    void query.refetch()
  }
  return {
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
  }
}
