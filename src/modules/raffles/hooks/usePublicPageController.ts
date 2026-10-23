import { useEffect, useState } from 'react'
import { authClient } from '../../../lib/auth-client'
import { currentUser } from '../../auth/services/session'
import { lookupOwnReservationByKey } from '../../purchases/server'
import { checkoutKey, readCheckout, recoverCheckout } from '../lib/checkout'
import { usePublicRaffle, usePublicRaffles } from './usePublicRaffles'

export function usePublicPageController() {
  const session = authClient.useSession()
  const [recovering, setRecovering] = useState(true)
  const [recoveryError, setRecoveryError] = useState(false)
  const [id, setId] = useState<string | null>(null)
  const [offset, setOffset] = useState(0)
  const list = usePublicRaffles(offset)
  const detail = usePublicRaffle(id)
  useEffect(() => {
    function navigate() {
      const match = /^#rifa\/([0-9a-f-]{36})$/i.exec(location.hash)
      setId(match?.[1] || null)
      if (match) window.scrollTo(0, 0)
    }
    navigate()
    const key = checkoutKey(
      new URLSearchParams(location.search).get('checkout'),
    )
    if (key) {
      try {
        const cart = readCheckout(localStorage.getItem(key))
        if (cart && /^[0-9a-f-]{36}$/i.test(cart.raffleId)) {
          location.hash = `rifa/${cart.raffleId}`
          setId(cart.raffleId)
        }
      } catch {
        /* Storage is optional for browsing. */
      }
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  // Run independently of public raffle visibility/profile gates (archived sales included).
  useEffect(() => {
    let live = true
    setRecovering(true)
    setRecoveryError(false)
    if (session.isPending) return
    async function recover() {
      try {
        const source = new URLSearchParams(location.search).get('checkout')
        const token =
          source || (id ? localStorage.getItem(`nova.cart.${id}`) : null)
        const key = checkoutKey(token)
        if (key && token) {
          const result = await recoverCheckout(
            localStorage.getItem(key),
            token,
            {
              lookup: async (idempotencyKey) => {
                const actor = await currentUser()
                return actor
                  ? lookupOwnReservationByKey({ data: { idempotencyKey } })
                  : null
              },
              available: async (cart) => cart.picks,
            },
          )
          if (live && result.kind === 'owned') {
            window.location.assign(`/mis-compras?id=${result.purchase.id}`)
            return
          }
        }
        if (live) setRecovering(false)
      } catch {
        if (live) setRecoveryError(true)
      }
    }
    void recover()
    return () => {
      live = false
    }
  }, [id, session.isPending, session.data?.user.id])
  const query = id ? detail : list
  return {
    recovering,
    recoveryError,
    id,
    offset,
    setOffset,
    list,
    detail,
    query,
  }
}
