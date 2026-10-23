import { useState } from 'react'
import { BusinessContactSettings } from './BusinessContact'
import './styles.css'
import { useAdminQuery, useAdminAction } from '../dashboard/hooks/useAdmin'
import { Feedback } from '../dashboard/components/Feedback'
import {
  adminPaymentMethods,
  addPaymentMethod,
  editPaymentMethod,
  activatePaymentMethod,
} from './server'
import { PaymentMethodList } from './PaymentMethodList'
import { PaymentMethodEditor } from './PaymentMethodEditor'
import type { ConfiguredMethod, PaymentMethod } from './domain'

const empty = {
  type: 'clabe' as PaymentMethod['type'],
  bank: '',
  beneficiary: '',
  number: '',
  instructions: '',
}
export function PaymentMethods() {
  const query = useAdminQuery('payment-methods', '', () =>
    adminPaymentMethods({ data: {} }),
  )
  const action = useAdminAction()
  const [editing, setEditing] = useState<ConfiguredMethod | null>(null)
  const [form, setForm] = useState(empty)
  function reset() {
    setEditing(null)
    setForm(empty)
  }
  return (
    <section aria-label="Métodos de pago" className="payment-method-settings">
      <BusinessContactSettings />
      <p>
        Destinos para transferencia manual. No procesamos pagos ni verificamos
        la titularidad. Los cambios solo afectan apartados nuevos.
      </p>
      <Feedback pending={query.isPending} error={query.error} />
      {action.error && <p role="alert">{action.error}</p>}
      {action.notice && <p role="status">{action.notice}</p>}
      {query.data && (
        <>
          <PaymentMethodList
            methods={query.data}
            busy={action.busy}
            onEdit={(row) => {
              setEditing(row)
              setForm({
                type: row.type,
                bank: row.bank,
                beneficiary: row.beneficiary,
                number: row.number,
                instructions: row.instructions,
              })
            }}
            onActivate={(row) =>
              void action.run(
                () =>
                  activatePaymentMethod({
                    data: { id: row.id, active: !row.active },
                  }),
                'Estado actualizado',
              )
            }
          />
          <PaymentMethodEditor
            form={form}
            editing={!!editing}
            busy={action.busy}
            onChange={setForm}
            onCancel={reset}
            onSubmit={async (event) => {
              event.preventDefault()
              const result = await action.run(
                () =>
                  editing
                    ? editPaymentMethod({ data: { ...form, id: editing.id } })
                    : addPaymentMethod({ data: form }),
                'Destino guardado',
              )
              if (result) reset()
            }}
          />
        </>
      )}
    </section>
  )
}
