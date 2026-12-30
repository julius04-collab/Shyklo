import { useState } from 'react'
import { block, report } from './store'
import { Choice, Sheet, nameOf } from './ui'

export const REASONS = ['Harassment or threats', 'Sexual messages I didn’t want', 'Scam or asking for money', 'Fake profile', 'Seems under 18', 'Something else']
export function SafetyMenu({ id, onClose, onGone, children }: { id: string; onClose: () => void; onGone: () => void; children?: React.ReactNode }) {
  const [view, setView] = useState<'menu' | 'block' | 'report'>('menu'), [why, setWhy] = useState(''), n = nameOf(id)
  if (view === 'block') return <Sheet title={`Block ${n}?`} onClose={onClose}><p>You won’t see each other, and your chat will be deleted. {n} won’t be told.</p><button className="btn danger" onClick={() => { block(id); onGone() }}>Block {n}</button><button className="btn ghost" onClick={onClose}>Cancel</button></Sheet>
  if (view === 'report') return <Sheet title={`Report ${n}`} onClose={onClose}><p className="mu">{n} will also be blocked and won’t be told. While Shyklo is in preview, reports stay on this device.</p><Choice label="Reason" options={REASONS} value={why} onPick={setWhy} /><button className="btn danger" disabled={!why} onClick={() => { report(id, why); onGone() }}>Report and block</button></Sheet>
  return <Sheet title={n} onClose={onClose}><div className="menu">{children}<button onClick={() => setView('block')}>Block</button><button className="bad" onClick={() => setView('report')}>Report</button></div></Sheet>
}
