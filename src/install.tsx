import { useState, useSyncExternalStore } from 'react'
import { hideInstall, useStore } from './store'
import { Icon, Sheet } from './ui'

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let ready: InstallEvent | null = null
const subs = new Set<() => void>(), tell = () => subs.forEach(f => f())
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ready = e as InstallEvent; tell() })
addEventListener('appinstalled', () => { ready = null; tell() })
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
// Installing makes no sense when the app is shown inside another page.
export const embedded = self !== top
const installed = embedded || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export function useInstall() {
  const e = useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => ready), [guide, setGuide] = useState(false)
  const start = async () => { if (e) { await e.prompt(); ready = null; tell() } else setGuide(true) }
  return { can: !installed && (!!e || ios), start, guide: guide && <Sheet title="Add Shyklo to your iPhone" onClose={() => setGuide(false)}><ol className="guide"><li>Open this page in Safari.</li><li>Tap the Share button.</li><li>Choose Add to Home Screen.</li><li>Tap Add.</li></ol></Sheet> }
}
export function InstallBanner() {
  const { can, start, guide } = useInstall(), s = useStore()
  if (!can || s.hideInstall) return null
  return <><div className="strip"><p><b>Install Shyklo</b><br />Open it like any other app, without the browser.</p><button className="btn small" onClick={start}>Install</button><button className="ib" aria-label="Not now" onClick={hideInstall}><Icon n="close" /></button></div>{guide}</>
}
