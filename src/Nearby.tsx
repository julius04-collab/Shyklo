import { useEffect, useState } from 'react'
import { INTERESTS, distance, named, questionFor } from './data'
import { Posts } from './Feed'
import { becomeVisible, hide, loadNearby, loadPerson, nearby, openChat, passWave, personById, toggleFriend, useStore, wave, waveBack } from './store'
import { SafetyMenu } from './Safety'
import { Avatar, Chips, Choice, Face, Header, Icon, Sheet, Switch, back, go, swap, useBusy } from './ui'

const FAR = ['Any distance', 'Within 10 km', 'Within 5 km', 'Within 2 km'] as const
let kept = { far: FAR[0] as string, likes: [] as string[] }

export function Nearby() {
  const [f, setF] = useState(kept), [sheet, setSheet] = useState(false), filter = (x: typeof kept) => { kept = x; setF(x) }, used = (f.far !== FAR[0] ? 1 : 0) + f.likes.length
  const s = useStore(), [now, setNow] = useState(Date.now()), on = s.visibleUntil > now, { busy, err, run } = useBusy(), [loaded, setLoaded] = useState(s.near.length > 0)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t) }, [])
  useEffect(() => { if (!on) return; const f = () => { if (document.visibilityState === 'visible') loadNearby().catch(() => { /* shows what it has */ }).finally(() => setLoaded(true)) }; f(); const t = setInterval(f, 45_000); return () => clearInterval(t) }, [on])
  const show = () => run(async () => { await becomeVisible(); setNow(Date.now()) }), toggle = () => { if (on) { hide(); setNow(Date.now()) } else show() }
  const max = Number(f.far.match(/\d+/)?.[0] ?? 99), people = nearby(s).filter(p => (max === 99 || (p.km ?? 99) <= max) && (!f.likes.length || p.interests.some(i => f.likes.includes(i))))
  return <><Header title="Nearby">{on && <button className="ib" aria-label={used ? `Filters, ${used} on` : 'Filters'} onClick={() => setSheet(true)}><Icon n="filter" />{used > 0 && <i className="dot" />}</button>}</Header><div className="scroll pad"><Switch on={on} onChange={toggle} title={on ? 'You are visible' : 'You are hidden'} note={on ? `Turns off at ${new Date(s.visibleUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Turn on to see and be seen'} />
    {err && <p className="tip err" role="alert">{err}</p>}
    {!on ? <div className="empty"><h2>Only visible people can look around</h2><p>Others see your first name, blurred photo{s.prefs.showAge && ', age'}{s.prefs.showDistance && ' and a rough distance'}. Never your exact location.</p><button className="btn" disabled={busy} onClick={show}>{busy ? 'Finding your area' : `Become visible for ${s.prefs.hours} ${s.prefs.hours === 1 ? 'hour' : 'hours'}`}</button></div>
      : people.length ? <div className="grid">{people.map(p => <button key={p.id} className="card" onClick={() => go('person-' + p.id)}><Face p={p} /><span><b>{named(p)}</b>{distance(p)}{p.km !== undefined && <br />}{s.chats[p.id] ? 'You’re talking' : s.waves[p.id] === 'back' ? <em>Waved back</em> : s.waves[p.id] === 'in' ? <em>Waved at you</em> : s.waves[p.id] ? 'You waved' : p.mood}</span></button>)}</div>
        : loaded ? <div className="empty"><h2>{used ? 'No one matches those filters' : 'No one is visible nearby right now'}</h2><p>{used ? 'Try a wider distance or fewer interests.' : 'You’ll show up for anyone who looks while you’re visible. Invite a friend to try it with you.'}</p>{used > 0 && <button className="btn" onClick={() => filter({ far: FAR[0], likes: [] })}>Clear filters</button>}</div> : <p className="mu mid pad" role="status">Looking around</p>}</div>
    {sheet && <Sheet title="Filters" onClose={() => setSheet(false)}><Choice label="Distance" options={[...FAR]} value={f.far} onPick={far => filter({ ...f, far })} /><h3>Into any of these</h3><Chips value={f.likes} onChange={likes => filter({ ...f, likes })} options={INTERESTS} /><button className="btn" onClick={() => setSheet(false)}>Show {people.length} {people.length === 1 ? 'person' : 'people'}</button><button className="btn ghost" onClick={() => filter({ far: FAR[0], likes: [] })}>Clear filters</button></Sheet>}</>
}

export function PersonPage({ id }: { id: string }) {
  const s = useStore(), p = personById(id), w = s.waves[id], chat = s.chats[id], [menu, setMenu] = useState(false), [ready, setReady] = useState(!!p), { busy, run } = useBusy()
  useEffect(() => { loadPerson(id).catch(() => { /* shows what it has */ }).finally(() => setReady(true)) }, [id])
  if (!p) return <><Header title="" backTo="nearby" />{ready && <div className="empty"><h2>This person isn’t available</h2></div>}</>
  const shared = p.interests.filter(x => s.me.interests.includes(x))
  return <><div className="scroll profile"><div className="hero"><Face p={p} alt={p.photo ? `Photo of ${p.name}` : `${p.name}, blurred photo`} /><button className="ib" aria-label="Back" onClick={() => back('nearby')}><Icon n="back" /></button><button className="ib right" aria-label={`Options for ${p.name}`} onClick={() => setMenu(true)}><Icon n="more" /></button><div><h1>{named(p)}</h1>{distance(p)}</div></div>
    <div className="pad person">{p.bio && <p>{p.bio}</p>}<dl>{p.interests.length > 0 && <div><dt>Into</dt><dd>{p.interests.join(', ')}</dd></div>}{shared.length > 0 && <div><dt>You both like</dt><dd>{shared.join(', ')}</dd></div>}<div><dt>Right now</dt><dd>{p.mood}</dd></div>{p.want && <div><dt>Here for</dt><dd>{p.want}</dd></div>}</dl>
      {chat ? <><button className="btn" onClick={() => go('chat-' + id)}>Message</button><button className="btn ghost" onClick={() => toggleFriend(id)}>{FRIEND[chat.friend]}</button>{p.blur && !p.photo && <p className="mu sm mid">The photo clears once you’ve each sent five messages.</p>}</>
        : w === 'back' ? <button className="btn red" onClick={() => go('ask-' + id)}>You both waved. Continue</button>
          : w === 'in' ? <><button className="btn red" disabled={busy} onClick={() => run(async () => { if (await waveBack(id)) go('ask-' + id) })}>{p.name} waved at you. Wave back</button><button className="btn ghost" onClick={() => { passWave(id); back('nearby') }}>Pass</button><p className="mu sm mid">{p.name} won’t be told if you pass.</p></>
          : p.open || w ? <><button className="btn" disabled={!!w} onClick={() => wave(id)}>{w ? `You waved at ${p.name}` : 'Wave'}</button><p className="mu sm mid">Chat opens only if you both wave.</p></> : <p className="mu sm mid">{p.name} can’t be waved at right now.</p>}</div>
    <section className="theirs"><Posts kind="by" arg={id} title="Posts" /></section></div>
    {menu && <SafetyMenu id={id} onClose={() => setMenu(false)} onGone={() => swap('nearby')} />}</>
}
export const FRIEND = { no: 'Add friend', sent: 'Cancel friend request', in: 'Accept friend request', yes: 'Remove friend' }

export function Ask({ id }: { id: string }) {
  const s = useStore(), p = personById(id), [a, setA] = useState(''), { busy, run } = useBusy(), pair = s.pairs[id]
  useEffect(() => { if (!p || !pair) swap('nearby'); else if (s.chats[id]) swap('chat-' + id) }, [p, id, pair, s.chats])
  if (!p || !pair) return null
  const q = questionFor(pair)
  return <><Header title={`You and ${p.name}`} backTo="nearby"><Avatar id={id} /></Header><div className="scroll pad form"><h2 className="big">{q.q}</h2><p className="mu">Answer to open the chat. You’ll see each other’s answers once you’ve both picked one.</p><Choice label={q.q} options={q.options} value={a} onPick={setA} /><button className="btn" disabled={!a || busy} onClick={() => run(() => openChat(id, a))}>{busy ? 'Opening the chat' : 'Open the chat'}</button></div></>
}
