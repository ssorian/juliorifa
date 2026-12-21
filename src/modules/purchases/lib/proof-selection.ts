export function proofSelectionError(file: { type: string; size: number }) {
  return ['image/png', 'image/jpeg', 'image/webp'].includes(file.type) &&
    file.size > 0 &&
    file.size <= 4 * 1024 * 1024
    ? null
    : 'Selecciona una foto o captura PNG, JPEG o WebP, máximo 4 MiB.'
}
