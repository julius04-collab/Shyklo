import { useState } from 'react'
import { block, report } from './store'
import { Choice, Sheet, nameOf, useBusy } from './ui'

export const REASONS = ['Harassment or threats', 'Sexual messages I didn’t want', 'Scam or asking for money', 'Fake profile', 'Seems under 18', 'Something else']
export function SafetyMenu({ id, onClose, onGone, children }: { id: string; onClose: () => void; onGone: () => void; children?: React.ReactNode }) {
  const [view, setView] = useState<'menu' | 'block' | 'report'>('menu'), [why, setWhy] = useState(''), [n] = useState(nameOf(id)), { busy, err, run } = useBusy(), bad = err && <p className="err" role="alert">{err}</p>
  if (view === 'block') return <Sheet title={`Block ${n}?`} onClose={onClose}><p>You won’t see each other, and your chat will be deleted. {n} won’t be told.</p>{bad}<button className="btn danger" disabled={busy} onClick={() => run(async () => { await block(id); onGone() })}>Block {n}</button><button className="btn ghost" onClick={onClose}>Cancel</button></Sheet>
  if (view === 'report') return <Sheet title={`Report ${n}`} onClose={onClose}><p className="mu">{n} will also be blocked and won’t be told. If you’ve been chatting, we get a copy of the last messages so we can check.</p><Choice label="Reason" options={REASONS} value={why} onPick={setWhy} />{bad}<button className="btn danger" disabled={!why || busy} onClick={() => run(async () => { await report(id, why); onGone() })}>Report and block</button></Sheet>
  return <Sheet title={n} onClose={onClose}><div className="menu">{children}<button onClick={() => setView('block')}>Block</button><button className="bad" onClick={() => setView('report')}>Report</button></div></Sheet>
}
