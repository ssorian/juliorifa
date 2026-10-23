import { methodLabels, methodTypes } from './domain'
import type { FormEvent } from 'react'
import type { PaymentMethod } from './domain'

export function PaymentMethodEditor({
  form,
  editing,
  busy,
  onChange,
  onSubmit,
  onCancel,
}: {
  form: Omit<PaymentMethod, 'id'>
  editing: boolean
  busy: boolean
  onChange: (form: Omit<PaymentMethod, 'id'>) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => Promise<void>
  onCancel: () => void
}) {
  return (
    <form onSubmit={onSubmit}>
      <h3>{editing ? 'Editar destino' : 'Agregar destino'}</h3>
      <label>
        Tipo
        <select
          value={form.type}
          onChange={(event) =>
            onChange({
              ...form,
              type: event.target.value as PaymentMethod['type'],
            })
          }
        >
          {methodTypes.map((type) => (
            <option key={type} value={type}>
              {methodLabels[type]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Banco
        <input
          required
          maxLength={100}
          value={form.bank}
          onChange={(event) => onChange({ ...form, bank: event.target.value })}
        />
      </label>
      <label>
        Beneficiario
        <input
          required
          maxLength={200}
          value={form.beneficiary}
          onChange={(event) =>
            onChange({ ...form, beneficiary: event.target.value })
          }
        />
      </label>
      <label>
        Número
        <input
          required
          inputMode="numeric"
          pattern={
            form.type === 'clabe'
              ? '[0-9]{18}'
              : form.type === 'card'
                ? '[0-9]{16}'
                : '[0-9]{1,20}'
          }
          maxLength={
            form.type === 'clabe' ? 18 : form.type === 'card' ? 16 : 20
          }
          value={form.number}
          onChange={(event) =>
            onChange({ ...form, number: event.target.value })
          }
        />
      </label>
      <label>
        Instrucciones (opcional)
        <textarea
          maxLength={2000}
          value={form.instructions}
          onChange={(event) =>
            onChange({ ...form, instructions: event.target.value })
          }
        />
      </label>
      <button className="button primary" disabled={busy}>
        Guardar destino
      </button>
      {editing && (
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={onCancel}
        >
          Cancelar edición
        </button>
      )}
    </form>
  )
}
