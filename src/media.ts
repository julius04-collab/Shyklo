// Photos, videos and voice notes. Files are kept on the phone by path, so each one is downloaded only once.
import { useEffect, useState } from 'react'
import { files, problem } from './server'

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
export const newId = () => crypto.randomUUID()
/** Remembers a file on this phone. Without a path it is a draft that hasn't been uploaded. */
export async function keep(blob: Blob, path = 'draft/' + newId()) {
  memory.set(path, blob)
  try { await run('readwrite', s => s.put(blob, path)) } catch { /* private browsing or full: kept for this visit only */ }
  return path
}
const local = async (path: string) => memory.get(path) ?? await run<Blob | undefined>('readonly', s => s.get(path)).catch(() => undefined)
export async function clearMedia() {
  memory.clear()
  try { await run('readwrite', s => s.clear()) } catch { /* nothing stored */ }
}
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/ogg': 'ogg' }
export const typeOf = (b: Blob) => b.type.split(';')[0]
export const pathFor = (folder: string, b: Blob) => `${folder}/${newId()}.${EXT[typeOf(b)] ?? 'bin'}`
export async function upload(path: string) {
  const blob = await local(path)
  if (!blob) throw new Error('That file is no longer on this phone.')
  const { error } = await files().upload(path, blob, { contentType: typeOf(blob), cacheControl: '31536000' })
  if (error && !/exists|duplicate/i.test(error.message)) throw problem(error)
}
/** Moves a draft to its real path and uploads it. */
export async function publish(draft: string, folder: string) {
  const blob = await local(draft)
  if (!blob) throw new Error('That photo is no longer on this phone. Pick it again.')
  const path = pathFor(folder, blob)
  await keep(blob, path)
  await upload(path)
  return path
}
const coming = new Map<string, Promise<Blob | undefined>>()
function fetchFile(path: string) {
  const now = coming.get(path)
  if (now) return now
  const p = files().download(path).then(({ data }) => { if (data) keep(data, path); return data ?? undefined }, () => undefined).finally(() => coming.delete(path))
  coming.set(path, p)
  return p
}
export function useMedia(path?: string, download = true) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    setUrl(undefined)
    if (!path) return
    let live = true, made = ''
    local(path).then(b => b ?? (download && !path.startsWith('draft/') ? fetchFile(path) : undefined)).then(b => { if (b && live) { memory.set(path, b); made = URL.createObjectURL(b); setUrl(made) } })
    return () => { live = false; if (made) URL.revokeObjectURL(made) }
  }, [path, download])
  return url
}
/** A link that lasts an hour, so a video can start before it has fully downloaded. */
export async function stream(path: string) {
  const { data, error } = await files().createSignedUrl(path, 3600)
  if (error) throw problem(error)
  return data.signedUrl
}

async function picture(blob: Blob) {
  const url = URL.createObjectURL(blob)
  try { const img = new Image(); img.src = url; await img.decode(); return img }
  catch { throw new Error('That photo couldn’t be opened. Try a JPG or PNG.') }
  finally { setTimeout(() => URL.revokeObjectURL(url), 5000) }
}
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
/** Shrinks a photo so uploads stay quick on mobile data. Redrawing also drops hidden GPS data. */
export async function shrinkPhoto(file: File, max = 1280): Promise<Blob> {
  const img = await picture(file), k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = canvas(img.naturalWidth * k, img.naturalHeight * k)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  return new Promise<Blob>((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('That photo couldn’t be opened. Try a JPG or PNG.')), 'image/jpeg', .82))
}
/** The blurred copy strangers see. The detail is thrown away here, so nobody can undo the blur. */
export async function blurOf(draft: string) {
  const blob = await local(draft)
  if (!blob) return undefined
  const img = await picture(blob), R = 4 / 5, w = Math.min(img.naturalWidth, img.naturalHeight * R), h = w / R
  let c = canvas(160, 200)
  c.getContext('2d')!.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h, 0, 0, 160, 200)
  for (const s of [80, 40, 20, 12, 20, 40, 80, 160]) { const n = canvas(s, s / R), x = n.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, n.width, n.height); c = n }
  return c.toDataURL('image/jpeg', .6)
}
export const MAX_VIDEO_SECONDS = 30
export async function checkVideo(file: File) {
  if (file.size > 25 * 1024 * 1024) throw new Error('That video is over 25 MB. Pick a smaller one.')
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
