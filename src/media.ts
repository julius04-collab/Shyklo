// Photos, videos and voice notes live in IndexedDB until Supabase Storage is connected.
import { useEffect, useState } from 'react'

const memory = new Map<string, Blob>()
const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('shyklo', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('media')
  r.onsuccess = () => ok(r.result)
  r.onerror = () => no(r.error)
})
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((ok, no) => {
      const tx = db.transaction('media', mode), r = fn(tx.objectStore('media'))
      tx.oncomplete = () => ok(r.result)
      tx.onerror = tx.onabort = () => no(tx.error)
    })
  } finally { db.close() }
}
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
export async function saveMedia(blob: Blob) {
  const id = newId()
  memory.set(id, blob)
  try { await run('readwrite', s => s.put(blob, id)) } catch { /* private browsing: kept for this visit only */ }
  return id
}
export async function clearMedia() {
  memory.clear()
  try { await run('readwrite', s => s.clear()) } catch { /* nothing stored */ }
}
export function useMedia(id?: string) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!id) { setUrl(undefined); return }
    let live = true, made = ''
    const get = async () => memory.get(id) ?? await run<Blob | undefined>('readonly', s => s.get(id)).catch(() => undefined)
    get().then(b => { if (b && live) { memory.set(id, b); made = URL.createObjectURL(b); setUrl(made) } })
    return () => { live = false; if (made) URL.revokeObjectURL(made) }
  }, [id])
  return url
}

/** Shrinks a photo so uploads stay quick on mobile data. Redrawing also drops hidden GPS data. */
export async function shrinkPhoto(file: File, max = 1280): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k))
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    return await new Promise<Blob>((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('empty')), 'image/jpeg', .82))
  } catch { throw new Error('That photo couldn’t be opened. Try a JPG or PNG.') }
  finally { URL.revokeObjectURL(url) }
}
export const MAX_VIDEO_SECONDS = 30
export async function checkVideo(file: File) {
  if (file.size > 40 * 1024 * 1024) throw new Error('That video is over 40 MB. Pick a smaller one.')
  const url = URL.createObjectURL(file)
  try {
    const secs = await new Promise<number>((ok, no) => {
      const v = document.createElement('video')
      v.preload = 'metadata'
      v.onloadedmetadata = () => ok(v.duration)
      v.onerror = () => no(new Error('That video couldn’t be opened.'))
      v.src = url
    })
    if (secs > MAX_VIDEO_SECONDS + .5) throw new Error(`Videos can be up to ${MAX_VIDEO_SECONDS} seconds.`)
  } finally { URL.revokeObjectURL(url) }
}
