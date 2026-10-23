import type { createRaffle } from '../../raffles/services/server'
import { useRaffleEditor } from '../hooks/useRaffleEditor'
import { ActionFeedback } from './Feedback'
import { AdminDialog } from './AdminDialog'
import { RaffleEditorPreview } from './RaffleEditorPreview'
import { editorSummary, statusLabel } from '../lib/raffle-editor'

export type AdminRaffle = Awaited<ReturnType<typeof createRaffle>>
export function RaffleEditor({
  raffle,
  onClose,
}: {
  raffle: AdminRaffle | null
  onClose: () => void
}) {
  const {
    saved,
    fields,
    features,
    imageError,
    action,
    immutable,
    field,
    addFiles,
    thumbnails,
    preview,
    save,
    setSelected,
    removeImage,
    addFeature,
    updateFeatureTitle,
    updateFeatureDescription,
    removeFeature,
  } = useRaffleEditor(raffle)
  return (
    <AdminDialog
      className="raffle-editor editor-dialog"
      label="Editor de rifa"
      onClose={onClose}
      busy={action.busy}
    >
      <header className="dialog-header">
        <div>
          <p className="small-eyebrow">// EDITOR DE RIFAS</p>
          <h2>{saved ? 'Editar rifa' : 'Crear nueva rifa'}</h2>
        </div>
        <button
          className="icon-button"
          aria-label="Cerrar"
          disabled={action.busy}
          onClick={onClose}
        >
          ×
        </button>
      </header>
      {saved && (
        <p>
          Rifa guardada: {saved.id}. Si una imagen falla puedes cerrar y
          reintentar; no se elimina el borrador.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <div className="editor-layout">
          <div className="editor-fields">
            <fieldset disabled={action.busy || immutable}>
              <section className="form-section">
                <h3>
                  <span>01</span>Producto y contenido
                </h3>
                <label>
                  Nombre del producto
                  <input
                    required
                    maxLength={200}
                    value={fields.title}
                    onChange={(e) => field('title', e.target.value)}
                  />
                </label>
                <label>
                  Descripción
                  <textarea
                    value={fields.description}
                    onChange={(e) => field('description', e.target.value)}
                  />
                </label>
                <h4>Imagen del producto</h4>
                <label
                  className="upload-zone"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    addFiles(Array.from(e.dataTransfer.files))
                  }}
                >
                  <div>
                    <strong>Sube una imagen o arrástrala aquí</strong>
                    <span>PNG, JPG o WebP · Máximo 2 MB</span>
                  </div>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    className="file-input"
                    aria-label="Imágenes reales PNG/JPEG/WebP, máximo 2 MB cada una"
                    onChange={(e) => {
                      addFiles(Array.from(e.target.files ?? []))
                      e.target.value = ''
                    }}
                  />
                </label>
                {imageError && <p role="alert">{imageError}</p>}
                <div className="image-library">
                  {thumbnails.map((image) => (
                    <div key={image.id}>
                      <button
                        type="button"
                        aria-label={`Seleccionar ${image.alt}`}
                        aria-pressed={preview?.id === image.id}
                        className={preview?.id === image.id ? 'selected' : ''}
                        onClick={() => setSelected(image.id)}
                      >
                        <img src={image.url} alt={image.alt} />
                      </button>
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Quitar ${image.alt}`}
                        onClick={() => removeImage(image.id)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                <div className="field-row">
                  <h4>Características</h4>
                  <button
                    type="button"
                    disabled={features.length >= 50}
                    onClick={addFeature}
                  >
                    Añadir característica
                  </button>
                </div>
                {features.map((f, i) => (
                  <div className="feature-row" key={i}>
                    <input
                      aria-label={`Característica ${i + 1}`}
                      value={f.title}
                      onChange={(e) => updateFeatureTitle(i, e)}
                    />
                    <input
                      aria-label={`Detalle ${i + 1}`}
                      value={f.description}
                      onChange={(e) => updateFeatureDescription(i, e)}
                    />
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={`Quitar característica ${i + 1}`}
                      onClick={() => removeFeature(i)}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </section>
              <section className="form-section">
                <h3>
                  <span>02</span>Fecha y estado
                </h3>
                <div className="form-grid">
                  <label>
                    Fecha del sorteo
                    <input
                      type="datetime-local"
                      required
                      value={fields.draw}
                      onChange={(e) => field('draw', e.target.value)}
                    />
                  </label>
                  <label>
                    Estado
                    <select
                      value={fields.status}
                      onChange={(e) => field('status', e.target.value)}
                    >
                      {(immutable
                        ? ['archived']
                        : [
                            'draft',
                            'active',
                            'scheduled',
                            'paused',
                            'closed',
                            'archived',
                          ]
                      ).map((status) => (
                        <option key={status} value={status}>
                          {statusLabel(status)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Cierre de ventas
                    <input
                      type="datetime-local"
                      required
                      value={fields.deadline}
                      onChange={(e) => field('deadline', e.target.value)}
                    />
                  </label>
                </div>
                <p className="field-help">
                  Hora civil de Ciudad de México (UTC−06), normalizada a ISO UTC
                  al guardar. Sorteo no anterior al cierre.
                </p>
              </section>
              <section className="form-section">
                <h3>
                  <span>03</span>Configuración de boletos
                </h3>
                <div className="form-grid">
                  {(['price', 'count', 'start'] as const).map((name) => (
                    <label key={name}>
                      {
                        {
                          price: 'Precio MXN por boleto',
                          count: 'Cantidad de boletos',
                          start: 'Número inicial (0 permitido)',
                        }[name]
                      }
                      <input
                        required
                        inputMode={name === 'price' ? 'decimal' : 'numeric'}
                        value={fields[name]}
                        onChange={(e) => field(name, e.target.value)}
                      />
                    </label>
                  ))}
                  <div className="numbering-preview">
                    <span>Rango de números</span>
                    <strong>
                      {
                        editorSummary(
                          fields.price,
                          fields.count,
                          fields.start,
                          fields.cost,
                          fields.expenses,
                        ).range
                      }
                    </strong>
                  </div>
                </div>
                <p className="field-help">
                  Los boletos comienzan disponibles. El backend impide renumerar
                  rifas con historial, aunque sus compras estén canceladas.
                </p>
              </section>
              <section className="form-section">
                <h3>
                  <span>04</span>Costos de la rifa
                </h3>
                <div className="form-grid">
                  {(['cost', 'expenses'] as const).map((name) => (
                    <label key={name}>
                      {name === 'cost' ? 'Costo premio MXN' : 'Gastos MXN'}
                      <input
                        required
                        inputMode="decimal"
                        value={fields[name]}
                        onChange={(e) => field(name, e.target.value)}
                      />
                    </label>
                  ))}
                </div>
                <details>
                  <summary>Opcionales avanzados</summary>
                  <label>
                    Fee bps (gasto administrativo; NO recargo)
                    <input
                      required
                      inputMode="numeric"
                      value={fields.fee}
                      onChange={(e) => field('fee', e.target.value)}
                    />
                  </label>
                </details>
              </section>
            </fieldset>

            <p>
              Crear guarda primero un borrador, después adjunta imágenes
              verificadas y solo entonces publica si elegiste Activa. Archivar
              conserva compras e historial; no existe borrado definitivo.
            </p>
            <ActionFeedback {...action} />
          </div>
          <RaffleEditorPreview fields={fields} image={preview} />
        </div>
        <footer className="dialog-footer">
          <button type="button" disabled={action.busy} onClick={onClose}>
            Cancelar
          </button>
          <button className="button primary" disabled={action.busy}>
            Guardar rifa
          </button>
        </footer>
      </form>
    </AdminDialog>
  )
}
