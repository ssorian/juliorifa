/** Download the server-produced CSV without transforming its contents. */
export function downloadInventoryCsv(text: string, raffleId: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: 'text/csv;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = `inventario-${raffleId}.csv`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
