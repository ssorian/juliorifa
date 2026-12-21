import { z } from 'zod'
import { adminListInput, ticketsInput } from '../raffles/schemas/backend'

export const adminPurchaseListInput = adminListInput.extend({
  sort: z.enum(['newest', 'review_oldest']).default('newest'),
}).strict()

export const reserveInput = ticketsInput.extend({
  idempotencyKey: z
    .string()
    .min(8)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/),
})
export const reservationKeyInput = z
  .object({ idempotencyKey: reserveInput.shape.idempotencyKey })
  .strict()
export const reviewInput = z
  .object({ id: z.uuid(), reason: z.string().trim().min(1).max(2000) })
  .strict()
