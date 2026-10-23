import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useOwnPurchase, useOwnAudit } from './useOwnPurchases'
import { ownKey, purchaseFlags } from '../lib/presentation'
import { cancelReservation } from '../server'
import { errorMessage } from '../../raffles/lib/presentation'
import { copyText } from '../lib/clipboard'
import { proofSelectionError } from '../lib/proof-selection'
import { usePublicDraw } from '../../raffles/hooks/usePublicRaffles'
import type { PurchaseDTO } from '../types'

export function usePurchaseDetail(userId: string, id: string) {
  const query = useOwnPurchase(userId, id, true)
  const audit = useOwnAudit(userId, id, !!query.data)
  const [now, setNow] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const client = useQueryClient()
  useEffect(() => {
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  async function refresh() {
    await client.invalidateQueries({ queryKey: ownKey(userId, 'detail', id) })
    await client.invalidateQueries({ queryKey: ownKey(userId, 'audit', id) })
    await client.invalidateQueries({
      queryKey: ['own-purchases', userId, 'list'],
    })
  }
  const deadlinePassed =
    now !== null && now >= Date.parse(query.data?.expiresAt || '')
  const refetch = query.refetch
  const status = query.data?.status
  useEffect(() => {
    if (status === 'awaiting_proof' && deadlinePassed) void refetch()
  }, [status, deadlinePassed, refetch])
  async function upload(file: File) {
    const invalid = proofSelectionError(file)
    if (invalid) {
      setMessage(invalid)
      return false
    }
    setBusy(true)
    setMessage('Enviando comprobante…')
    let received = false
    try {
      const response = await fetch(`/api/uploads/proofs/${id}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': file.type },
        body: file,
      })
      if (!response.ok) {
        if (response.status === 429)
          setMessage(
            'Demasiados intentos. Espera un minuto y vuelve a intentar.',
          )
        else {
          const body = await response.json().catch(() => null)
          setMessage(
            errorMessage(new Error(body?.error || 'BACKEND_UNAVAILABLE')),
          )
        }
      } else {
        received = true
        setMessage(
          'Comprobante recibido. Consulta el estado actualizado; el pago requiere revisión manual.',
        )
      }
    } catch {
      setMessage(
        'No pudimos confirmar el envío. Actualiza antes de reintentar.',
      )
    } finally {
      try {
        await refresh()
      } catch {
        setMessage(
          'No pudimos actualizar el estado. Consulta el apartado antes de reintentar.',
        )
      } finally {
        setBusy(false)
      }
    }
    return received
  }
  async function copy(value: string, label: string) {
    setMessage('Copiando…')
    const copied = await copyText(value)
    setMessage(
      copied
        ? `${label}: copiado.`
        : `No pudimos copiar ${label.toLowerCase()}. Selecciona y copia el valor manualmente.`,
    )
  }
  async function cancel() {
    setBusy(true)
    try {
      const result = await cancelReservation({ data: { id } })
      setMessage(
        result.status === 'expired'
          ? 'El plazo venció y los boletos se liberaron.'
          : 'Apartado cancelado.',
      )
    } catch (e) {
      setMessage(errorMessage(e))
    } finally {
      try {
        await refresh()
      } catch {
        setMessage(
          'No pudimos actualizar el estado. Consulta el apartado antes de reintentar.',
        )
      } finally {
        setBusy(false)
      }
    }
  }
  const p = query.data
  const flags = p ? purchaseFlags(p.status, p.expiresAt, now) : null
  const seconds =
    now === null || !p
      ? null
      : Math.max(0, Math.floor((Date.parse(p.expiresAt) - now) / 1000))
  function requestCancel() {
    if (window.confirm('¿Cancelar el apartado y liberar tus boletos?'))
      void cancel()
  }
  function requestRefresh() {
    void refresh().catch(() => setMessage('No pudimos actualizar el estado.'))
  }
  return {
    query,
    audit,
    busy,
    message,
    flags,
    seconds,
    upload,
    copy,
    requestCancel,
    requestRefresh,
  }
}

// Keep the draw query mounted with Winner, only after detail loading succeeds.
export function usePurchaseWinner(purchase: PurchaseDTO) {
  const draw = usePublicDraw(purchase.raffleId)
  return purchase.status === 'paid' &&
    draw.data &&
    purchase.tickets.includes(draw.data.winnerTicket)
    ? draw.data
    : null
}
