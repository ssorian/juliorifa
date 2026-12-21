import { useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { currentUser } from '../../auth/services/session'
import { reservationDialog } from '../lib/reservation-dialog'
import { salesState } from '../lib/sales-state'
import { createReservation } from '../../purchases/server'
import { availableInventory, suggestedTickets } from '../services/server'
import {
  useSuggestedTickets,
  useRaffleAvailability,
  useRaffleAvailabilityRefresh,
} from '../hooks/useRaffleAvailability'
import { useInventoryPage } from '../hooks/useInventoryPage'
import { useCheckoutIntent } from '../hooks/useCheckoutIntent'
import { errorMessage, parseTicket, ticketLabel } from '../lib/presentation'
import type { PublicRaffleDTO } from '../types/public'

export function useTicketSelection(raffle: PublicRaffleDTO) {
  const cart = useCheckoutIntent(raffle)
  const { selected, setSelected } = cart
  const [from, setFrom] = useState(raffle.startNumber)
  const inventory = useInventoryPage(raffle.id, from)
  const availability = useRaffleAvailability(raffle.id)
  const suggestions = useSuggestedTickets(raffle.id, selected)
  const refreshAvailability = useRaffleAvailabilityRefresh(raffle.id)
  const [search, setSearch] = useState('')
  const [result, setResult] = useState<number | null>(null)
  const [quantity, setQuantity] = useState(10)
  const [busy, setBusy] = useState(false)
  const [accessId, setAccessId] = useState<string | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [actorId, setActorId] = useState<string | null>(null)
  const [reservedId, setReservedId] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const paymentDialog = reservationDialog(reservedId, actorId)
  const notice = salesState(availability, inventory, suggestions)
  const open =
    notice === null &&
    inventory.isSuccess &&
    inventory.data.salesOpen === true &&
    suggestions.isSuccess &&
    suggestions.data.salesOpen === true &&
    availability.isSuccess &&
    availability.data.salesOpen === true &&
    !cart.restoring
  const pad = (n: number) =>
    ticketLabel(n, raffle.startNumber, raffle.ticketCount)
  function toggle(n: number) {
    if (selected.includes(n)) setSelected(selected.filter((x) => x !== n))
    else if (open && selected.length < 1000) setSelected([...selected, n])
    else cart.setMessage('Máximo 1,000 boletos. La venta debe estar abierta.')
  }
  async function find(event: React.FormEvent) {
    event.preventDefault()
    if (!open || busy) return
    setResult(null)
    const n = parseTicket(search, raffle.startNumber, raffle.ticketCount)
    if (n === null) {
      cart.setMessage('Escribe un número entero dentro del rango.')
      return
    }
    setBusy(true)
    try {
      const page = await refreshAvailability(() =>
        availableInventory({
          data: { id: raffle.id, from: n, limit: 1 },
        }),
      )
      if (page.salesOpen && page.tickets[0]?.state === 'available') {
        setResult(n)
        cart.setMessage(
          'Número disponible. La disponibilidad se verifica al apartar.',
        )
      } else cart.setMessage('Número no disponible o venta cerrada.')
    } catch (e) {
      cart.setMessage(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  function random(event: React.FormEvent) {
    event.preventDefault()
    return addRandom(quantity)
  }
  async function addRandom(count: number) {
    if (!open || busy) return
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count + selected.length > 1000
    ) {
      cart.setMessage('Elige una cantidad entera; máximo 1,000 en total.')
      return
    }
    setBusy(true)
    try {
      const page = await refreshAvailability(() =>
        suggestedTickets({
          data: { id: raffle.id, exclude: selected, limit: count },
        }),
      )
      if (!page.salesOpen) {
        cart.setMessage('La venta está cerrada.')
        return
      }
      const pool = page.suggestions
      if (pool.length < count) {
        cart.setMessage(
          `Hay ${page.eligible} disponibles sin seleccionar en toda la rifa. Elige una cantidad menor.`,
        )
        return
      }
      setSelected([...selected, ...pool.slice(0, count)])
      cart.setMessage(
        `${count === 1 ? 'Agregamos 1 boleto' : `Agregamos ${count} boletos`} al azar; se verifican al apartar.`,
      )
    } catch (e) {
      cart.setMessage(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  async function review() {
    if (busy || !selected.length || !open) return
    setBusy(true)
    try {
      const id = await cart.persist()
      const user = await currentUser()
      setReservedId(null)
      setActorId(user?.id ?? null)
      setAccessId(user ? null : id)
      dialog.current?.showModal()
    } catch {
      cart.setMessage(
        'No pudimos verificar la sesión o guardar la intención. Intenta nuevamente.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function confirm() {
    if (busy || !open) return
    setBusy(true)
    try {
      const id = await cart.persist()
      const purchase = await createReservation({
        data: { raffleId: raffle.id, tickets: selected, idempotencyKey: id },
      })
      cart.clear()
      setReservedId(purchase.id)
      void queryClient.invalidateQueries({
        queryKey: ['public-inventory', raffle.id],
      })
      void queryClient.invalidateQueries({
        queryKey: ['own-purchases', actorId],
      })
    } catch (e) {
      cart.setMessage(errorMessage(e))
      dialog.current?.close()
      await queryClient.invalidateQueries({
        queryKey: ['public-inventory', raffle.id],
      })
    } finally {
      setBusy(false)
    }
  }
  return {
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
  }
}
