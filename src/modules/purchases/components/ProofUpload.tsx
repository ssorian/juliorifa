import { useEffect, useRef, useState } from 'react'
import { LoadingIndicator } from '../../../components/LoadingIndicator'
import { prepareProof } from '../lib/proof-compress'

const IMAGE_TYPES = 'image/png,image/jpeg,image/webp'
const FILE_LABEL = 'Subir comprobante (PNG, JPEG o WebP; máximo 4 MiB)'

export function ProofUpload({
  busy,
  onSend,
}: {
  busy: boolean
  onSend: (file: File) => Promise<boolean>
}) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<{ file: File; url: string } | null>(
    null,
  )
  const [error, setError] = useState('')
  const [preparing, setPreparing] = useState(false)
  const [dragging, setDragging] = useState(false)
  const sending = useRef(false)
  const [pending, setPending] = useState(false)
  const selection = useRef(0)
  const locked = busy || pending || preparing

  useEffect(() => {
    if (!file) {
      setPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setPreview({ file, url })
    return () => URL.revokeObjectURL(url)
  }, [file])

  async function select(selected: File | undefined) {
    if (!selected || locked) return
    const id = ++selection.current
    setError('')
    setPreparing(true)
    try {
      const result = await prepareProof(selected)
      if (id !== selection.current) return
      if ('error' in result) {
        setError(result.error)
        setFile(null)
      } else setFile(result.file)
    } finally {
      if (id === selection.current) setPreparing(false)
    }
  }

  async function send() {
    if (!file || busy || sending.current) return
    sending.current = true
    setPending(true)
    try {
      if (await onSend(file)) setFile(null)
    } finally {
      sending.current = false
      setPending(false)
    }
  }

  const picker = (label: string, accept: string, capture?: 'environment') => (
    <input
      type="file"
      accept={accept}
      capture={capture}
      aria-label={label}
      disabled={locked}
      onChange={(event) => {
        const selected = event.target.files?.[0]
        event.target.value = ''
        void select(selected)
      }}
    />
  )

  return (
    <section className="proof-upload" id="comprobante">
      <h3>Envía tu comprobante</h3>
      <p className="proof-upload__hint">
        Foto o captura de tu transferencia. Solo tú y administración pueden
        verla.
      </p>
      {!file ? (
        <div
          className={`proof-drop${dragging ? ' is-dragging' : ''}`}
          onDragOver={(event) => {
            event.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault()
            setDragging(false)
            void select(event.dataTransfer.files?.[0])
          }}
        >
          <span className="button primary proof-pick proof-pick--camera">
            Tomar foto
            {picker('Tomar foto del comprobante', IMAGE_TYPES, 'environment')}
          </span>
          <span className="button secondary proof-pick">
            Elegir archivo o captura
            {picker(FILE_LABEL, IMAGE_TYPES)}
          </span>
          <p className="proof-drop__meta">
            <span className="proof-drop__desktop">O arrástralo aquí. </span>
            PNG, JPEG o WebP · máximo 4 MiB. Las fotos grandes se reducen
            automáticamente.
          </p>
        </div>
      ) : (
        <div className="proof-selected">
          {preview?.file === file && (
            <img
              src={preview.url}
              alt="Vista previa del comprobante seleccionado"
            />
          )}
          <p className="proof-selected__name">
            {file.name} · {(file.size / 1024).toFixed(0)} KB
          </p>
          <button
            className="button primary proof-send"
            disabled={busy || pending}
            onClick={() => void send()}
          >
            Enviar comprobante
          </button>
          <button
            className="button secondary proof-change"
            disabled={busy || pending}
            onClick={() => setFile(null)}
          >
            Cambiar archivo
          </button>
        </div>
      )}
      {preparing && <LoadingIndicator label="Preparando foto…" inline />}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
