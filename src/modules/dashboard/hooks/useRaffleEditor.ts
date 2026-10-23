import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { createRaffle, updateRaffle } from '../../raffles/services/server'
import { decimalCents, mexicoISO, mexicoInput } from '../lib/admin'
import { useAdminAction } from './useAdmin'
import type { z } from 'zod'
import type { raffleInput } from '../../raffles/schemas/backend'
import type { AdminRaffle } from '../components/RaffleEditor'

export function useRaffleEditor(raffle: AdminRaffle | null) {
  const [saved, setSaved] = useState(raffle)
  const [files, setFiles] = useState<File[]>([])
  const [images, setImages] = useState(raffle?.images ?? [])
  const [fields, setFields] = useState({
    title: raffle?.title ?? '',
    description: raffle?.description ?? '',
    price: ((raffle?.priceCents ?? 2500) / 100).toFixed(2),
    fee: String(raffle?.feeBps ?? 0),
    cost: ((raffle?.prizeCostCents ?? 0) / 100).toFixed(2),
    expenses: ((raffle?.expensesCents ?? 0) / 100).toFixed(2),
    count: String(raffle?.ticketCount ?? 10000),
    start: String(raffle?.startNumber ?? 0),
    deadline: raffle ? mexicoInput(raffle.salesDeadline) : '',
    draw: raffle ? mexicoInput(raffle.drawAt) : '',
    status:
      raffle?.status === 'drawn' ? 'archived' : (raffle?.status ?? 'draft'),
  })
  const [features, setFeatures] = useState(raffle?.features ?? [])
  const [localImages, setLocalImages] = useState<{ file: File; url: string }[]>(
    [],
  )
  const [selected, setSelected] = useState<string | null>(null)
  const [imageError, setImageError] = useState('')
  const objectURLs = useRef(new Map<File, string>())
  useEffect(() => {
    const urls = objectURLs.current
    for (const [file, url] of urls) {
      if (!files.includes(file)) {
        URL.revokeObjectURL(url)
        urls.delete(file)
      }
    }
    setLocalImages(
      files.map((file) => {
        const url = urls.get(file) ?? URL.createObjectURL(file)
        urls.set(file, url)
        return { file, url }
      }),
    )
  }, [files])
  useEffect(
    () => () => {
      for (const url of objectURLs.current.values()) URL.revokeObjectURL(url)
      objectURLs.current.clear()
    },
    [],
  )
  const action = useAdminAction()
  const immutable = raffle?.status === 'drawn' || raffle?.status === 'archived'
  function field(name: keyof typeof fields, value: string) {
    setFields((old) => ({ ...old, [name]: value }))
  }
  function addFiles(incoming: File[]) {
    if (action.busy || immutable) return
    const valid = incoming.filter(
      (file) =>
        ['image/png', 'image/jpeg', 'image/webp'].includes(file.type) &&
        file.size > 0 &&
        file.size <= 2097152,
    )
    setImageError(
      valid.length !== incoming.length
        ? 'Imagen inválida: PNG/JPEG/WebP de hasta 2 MB.'
        : '',
    )
    setFiles((old) => [...old, ...valid])
  }
  const thumbnails = [
    ...images.map((image) => ({
      id: image.key,
      url: image.mediaUrl,
      alt: image.alt,
    })),
    ...localImages.map(({ file, url }) => ({ id: url, url, alt: file.name })),
  ]
  const preview =
    thumbnails.find((image) => image.id === selected) ?? thumbnails.at(0)
  async function save() {
    await action.run(async () => {
      const data: z.infer<typeof raffleInput> = {
        title: fields.title,
        description: fields.description,
        priceCents: decimalCents(fields.price),
        feeBps: Number(fields.fee),
        prizeCostCents: decimalCents(fields.cost),
        expensesCents: decimalCents(fields.expenses),
        ticketCount: Number(fields.count),
        startNumber: Number(fields.start),
        salesDeadline:
          saved && fields.deadline === mexicoInput(saved.salesDeadline)
            ? saved.salesDeadline
            : mexicoISO(fields.deadline),
        drawAt:
          saved && fields.draw === mexicoInput(saved.drawAt)
            ? saved.drawAt
            : mexicoISO(fields.draw),
        status: fields.status,
        features,
        images: images.map(({ key, alt }) => ({ key, alt })),
      }
      let current = saved
      if (!current) {
        current = await createRaffle({
          data: { ...data, status: 'draft', images: [] },
        })
        setSaved(current)
        await action.refresh()
      }
      if (
        saved &&
        JSON.stringify(current.images.map((i) => i.key)) !==
          JSON.stringify(images.map((i) => i.key))
      ) {
        current = await updateRaffle({
          data: {
            ...data,
            id: current.id,
            status: current.status === 'draft' ? 'draft' : data.status,
          },
        })
        setSaved(current)
      }
      // An existing UUID is retained after every successful step, including partial failures.
      for (const file of files) {
        if (
          !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
          file.size > 2097152 ||
          !file.size
        )
          throw new Error(
            'Imagen inválida: PNG/JPEG/WebP de hasta 2 MB. El borrador permanece guardado.',
          )
        const response = await fetch(`/api/uploads/images/${current.id}`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': file.type },
          body: file,
        })
        if (!response.ok)
          throw new Error(
            `No se pudo subir ${file.name}. Rifa ${current.id} guardada; reintenta desde el borrador.`,
          )
        const asset: { key: string } = await response.json()
        current = await updateRaffle({
          data: {
            ...data,
            id: current.id,
            status: current.status === 'draft' ? 'draft' : data.status,
            images: [
              ...current.images.map(({ key, alt }) => ({ key, alt })),
              { key: asset.key, alt: file.name.slice(0, 200) },
            ],
          },
        })
        setSaved(current)
        setImages(current.images)
        setFiles((old) => old.filter((f) => f !== file))
        await action.refresh()
      }
      current = await updateRaffle({
        data: {
          ...data,
          id: current.id,
          images: current.images.map(({ key, alt }) => ({ key, alt })),
        },
      })
      setSaved(current)
      return current
    }, 'Rifa guardada en servidor.')
  }
  function removeImage(id: string) {
    setImages((old) => old.filter((item) => item.key !== id))
    setFiles((old) =>
      old.filter(
        (file) =>
          !localImages.some((item) => item.file === file && item.url === id),
      ),
    )
  }
  function addFeature() {
    setFeatures((old) => [...old, { title: '', description: '' }])
  }
  function updateFeatureTitle(i: number, e: ChangeEvent<HTMLInputElement>) {
    setFeatures((old) =>
      old.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)),
    )
  }
  function updateFeatureDescription(
    i: number,
    e: ChangeEvent<HTMLInputElement>,
  ) {
    setFeatures((old) =>
      old.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)),
    )
  }
  function removeFeature(index: number) {
    setFeatures((old) => old.filter((_, j) => j !== index))
  }
  return {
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
  }
}
