import { type ReactNode, useEffect, useRef, useState } from 'react'
import type { Person } from './data'
import { useMedia } from './media'
import { personById, useStore } from './store'
import { onToast } from './toast'

export { toast } from './toast'

const PATHS = {
  home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />, near: <><circle cx="12" cy="12" r="2.5" /><path d="M7 17a7 7 0 0 1 0-10M17 7a7 7 0 0 1 0 10M4 20a11.3 11.3 0 0 1 0-16M20 4a11.3 11.3 0 0 1 0 16" /></>,
  post: <><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M12 8v8M8 12h8" /></>, chats: <path d="M4 5h16v12h-9l-5 4v-4H4z" />, you: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-9 15-9 16 0" /></>,
  like: <path d="M12 20C3 14 3 5 8 5c2.5 0 4 2.5 4 2.5S13.5 5 16 5c5 0 5 9-4 15z" />, reply: <path d="M20 12a8 8 0 1 0-3.5 6.5L20 20z" />, back: <path d="M15 5l-7 7 7 7" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11c0 9 14 9 14 0M12 18v3" /></>, photo: <><rect x="3" y="4" width="18" height="16" rx="3" /><path d="m4 17 5-5 4 4 3-3 4 4" /></>,
  send: <path d="M12 20V5M6 11l6-6 6 6" />, play: <path d="M7 5l12 7-12 7z" fill="currentColor" />, stop: <path d="M7 6h3v12H7zM14 6h3v12h-3z" fill="currentColor" />, more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3" />,
  smile: <><circle cx="12" cy="12" r="9" /><path d="M8 14c2 3 6 3 8 0M9 9.5h.01M15 9.5h.01" /></>, close: <path d="M6 6l12 12M18 6L6 18" />, share: <path d="M12 15V4M8 7l4-4 4 4M5 12v8h14v-8" />, repost: <path d="M7 4L4 7l3 3M4 7h12a4 4 0 0 1 4 4M17 20l3-3-3-3M20 17H8a4 4 0 0 1-4-4" />, link: <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />, save: <path d="M6 4h12v16l-6-4-6 4z" />, bell: <path d="M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4" />, search: <><circle cx="11" cy="11" r="7" /><path d="M16 16l5 5" /></>, filter: <path d="M4 7h16M7 12h10M10 17h4" />, next: <path d="M9 5l7 7-7 7" />, bin: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
}
export type IconName = keyof typeof PATHS
export const Icon = ({ n }: { n: IconName }) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true">{PATHS[n]}</svg>
export const Mark = () => <svg className="mark" viewBox="0 0 86 100" fill="currentColor" aria-hidden="true"><path d="M40 0v76A38 38 0 0 1 40 0z" /><path d="M46 24v76a38 38 0 0 0 0-76z" /></svg>
export const Logo = () => <span className="logo"><Mark />shyklo</span>

// Hash routes, so the phone's back button works: #nearby, #person-tolu, #chat-tolu
let depth = 0
export const go = (to: string) => { depth++; location.hash = to }
export const back = (to: string) => { if (depth > 0) { depth--; history.back() } else location.replace('#' + to) }
export const swap = (to: string) => location.replace('#' + to)
export function useRoute() {
  const read = () => { const [name, ...rest] = location.hash.slice(1).split('-'); return { name: name || 'home', id: rest.join('-') } }
  const [r, setR] = useState(read)
  useEffect(() => { const f = () => setR(read()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}

/** True when there's room for two columns side by side. */
export function useWide() {
  const q = useRef(matchMedia('(min-width: 960px)')), [on, setOn] = useState(q.current.matches)
  useEffect(() => { const m = q.current, f = () => setOn(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return on
}

export function Avatar({ id, big }: { id: string; big?: boolean }) {
  const { me } = useStore(), p = id === 'me' ? me : personById(id), src = useMedia(p?.photo) ?? p?.blur, c = 'av' + (big ? ' big' : '')
  return src ? <img className={c} src={src} alt="" /> : <span className={c + ' letter'} aria-hidden="true">{p?.name[0]?.toUpperCase() ?? '?'}</span>
}
/** Someone's large picture: blurred until they've talked, or their initial if they haven't added one. */
export function Face({ p, alt = '' }: { p: Person; alt?: string }) {
  const src = useMedia(p.photo) ?? p.blur
  return src ? <img src={src} alt={alt} /> : <span className="noface" aria-hidden="true">{p.name[0]?.toUpperCase()}</span>
}
export const nameOf = (id: string) => id === 'me' ? 'You' : personById(id)?.name ?? 'Someone'
/** Runs something slow from a button: shows it is busy and keeps the error to display. */
export function useBusy() {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), on = useRef(false)
  const run = async (f: () => Promise<unknown>) => {
    if (on.current) return
    on.current = true; setBusy(true); setErr('')
    try { await f() } catch (e) { setErr((e as Error).message) } finally { on.current = false; setBusy(false) }
  }
  return { busy, err, setErr, run }
}

export const Choice = <T extends string>({ label, options, value, onPick }: { label: string; options: T[]; value: string; onPick: (v: T) => void }) =>
  <div role="radiogroup" aria-label={label}>{options.map(o => <button type="button" key={o} className="opt" role="radio" aria-checked={value === o} onClick={() => onPick(o)}>{o}</button>)}</div>
export const Switch = ({ on, onChange, title, note }: { on: boolean; onChange: () => void; title: string; note?: string }) =>
  <button type="button" className="switch" role="switch" aria-checked={on} onClick={onChange}><span><b>{title}</b>{note && <small>{note}</small>}</span><i /></button>
export const Chips = ({ value, onChange, options }: { value: string[]; onChange: (v: string[]) => void; options: string[] }) =>
  <div className="chips">{options.map(o => { const on = value.includes(o); return <button type="button" key={o} aria-pressed={on} disabled={!on && value.length >= 5} onClick={() => onChange(on ? value.filter(x => x !== o) : [...value, o])}>{o}</button> })}</div>

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} className="sheet" aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} onClick={e => { if (e.target === ref.current) onClose() }}>
    <div><header><h2>{title}</h2><button className="ib" aria-label="Close" onClick={onClose}><Icon n="close" /></button></header>{children}</div>
  </dialog>
}
export function Toaster() {
  const [t, setT] = useState('')
  useEffect(() => { let timer = 0; onToast(x => { setT(x); clearTimeout(timer); timer = window.setTimeout(() => setT(''), 2000 + x.length * 45) }); return () => clearTimeout(timer) }, [])
  return <div className="toast" role="status">{t && <span>{t}</span>}</div>
}
export const LinkRow = ({ to, children, note }: { to: string; children: ReactNode; note?: ReactNode }) => <button type="button" className="opt plain" onClick={() => go(to)}><span>{children}</span><span className="mu end">{note}<Icon n="next" /></span></button>
export function Header({ title, backTo, children }: { title: ReactNode; backTo?: string; children?: ReactNode }) {
  return <header className={'hd' + (backTo ? ' sub' : '')}>{backTo && <button className="ib" aria-label="Back" onClick={() => back(backTo)}><Icon n="back" /></button>}{typeof title === 'string' ? <h1>{title}</h1> : title}{children}</header>
}
/** Lets the user pick a file with a normal styled button. */
export function Pick({ accept, onFile, label, children, className = 'ib' }: { accept: string; onFile: (f: File) => void; label: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLInputElement>(null)
  return <><button type="button" className={className} aria-label={label} onClick={() => ref.current!.click()}>{children}</button>
    <input ref={ref} type="file" accept={accept} hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f) }} /></>
}
