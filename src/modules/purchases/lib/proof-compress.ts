import { proofSelectionError } from './proof-selection'

export const PROOF_MAX_BYTES = 4 * 1024 * 1024
const COMPRESSIBLE = ['image/png', 'image/jpeg', 'image/webp']
// Longest side in px and JPEG quality, tried in order until the result fits.
const STEPS: ReadonlyArray<readonly [number, number]> = [
  [2560, 0.85],
  [2048, 0.8],
  [1600, 0.75],
  [1280, 0.7],
]

export type Encode = (maxSide: number, quality: number) => Promise<Blob | null>

export function needsCompression(file: { type: string; size: number }) {
  return COMPRESSIBLE.includes(file.type) && file.size > PROOF_MAX_BYTES
}

export async function shrinkWith(encode: Encode, limit = PROOF_MAX_BYTES) {
  for (const [side, quality] of STEPS) {
    const out = await encode(side, quality)
    if (out && out.size > 0 && out.size <= limit) return out
  }
  return null
}

/**
 * Validates a selected proof; oversized phone photos are re-encoded as JPEG
 * in the browser so they fit the limit. The server still validates bytes/MIME.
 */
export async function prepareProof(
  file: File,
  encode?: Encode,
): Promise<{ file: File } | { error: string }> {
  if (!needsCompression(file)) {
    const error = proofSelectionError(file)
    return error ? { error } : { file }
  }
  const browser = encode ? null : browserEncoder(file)
  try {
    const blob = await shrinkWith(encode ?? browser!.encode).catch(() => null)
    if (!blob)
      return {
        error:
          'No pudimos reducir la foto. Toma una captura de pantalla del comprobante o elige otro archivo.',
      }
    const name = `${file.name.replace(/\.[^.]*$/, '') || 'comprobante'}.jpg`
    return { file: new File([blob], name, { type: 'image/jpeg' }) }
  } finally {
    browser?.close()
  }
}

function browserEncoder(file: File) {
  let bitmap: Promise<ImageBitmap> | undefined
  return {
    async encode(maxSide: number, quality: number) {
      const img = await (bitmap ??= createImageBitmap(file))
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      const ctx = canvas.getContext('2d')
      if (!ctx) return null
      ctx.fillStyle = '#fff' // JPEG has no transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      return new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality),
      )
    },
    close() {
      void bitmap?.then((b) => b.close()).catch(() => {})
    },
  }
}
