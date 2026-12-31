import { useEffect, useState } from 'react'
import { INTERESTS, personById, questionFor } from './data'
import { PostCard } from './Feed'
import { bothDating, nearby, openChat, passWave, setVisible, toggleFriend, useStore, visiblePosts, wave, waveBack } from './store'
import { SafetyMenu } from './Safety'
import { Avatar, Chips, Choice, Header, Icon, Sheet, Switch, back, go, swap } from './ui'

const FAR = ['Any distance', 'Within 3 km', 'Within 1 km'] as const, km = (d: string) => Number(d.match(/\d+/)?.[0] ?? 99)
let kept = { far: FAR[0] as string, likes: [] as string[] }

export function Nearby() {
  const [f, setF] = useState(kept), [sheet, setSheet] = useState(false), filter = (x: typeof kept) => { kept = x; setF(x) }, used = (f.far !== FAR[0] ? 1 : 0) + f.likes.length
  const s = useStore(), [now, setNow] = useState(Date.now()), [note, setNote] = useState(''), on = s.visibleUntil > now
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t) }, [])
  const toggle = () => {
    setNote(''); setVisible(!on); setNow(Date.now())
    // The position isn't kept or sent yet: the server will store only an approximate area.
    if (!on) navigator.geolocation?.getCurrentPosition(() => setNote('Location is working. These are sample people until Shyklo is live.'), () => setNote('Location is off or blocked. You’re seeing sample people for now.'), { timeout: 10_000, maximumAge: 300_000 })
  }
  const max = f.far === FAR[1] ? 3 : f.far === FAR[2] ? 1 : 99, people = nearby(s).filter(p => km(p.distance) <= max && (!f.likes.length || p.interests.some(i => f.likes.includes(i))))
  return <><Header title="Nearby">{on && <button className="ib" aria-label={used ? `Filters, ${used} on` : 'Filters'} onClick={() => setSheet(true)}><Icon n="filter" />{used > 0 && <i className="dot" />}</button>}</Header><div className="scroll pad"><Switch on={on} onChange={toggle} title={on ? 'You are visible' : 'You are hidden'} note={on ? `Turns off at ${new Date(s.visibleUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Turn on to see and be seen'} />
    {on && note && <p className="tip" role="status">{note}</p>}
    {!on ? <div className="empty"><h2>Only visible people can look around</h2><p>Others see your first name, age, blurred photo and a rough distance. Never your exact location.</p><button className="btn" onClick={toggle}>Become visible for {s.prefs.hours} {s.prefs.hours === 1 ? 'hour' : 'hours'}</button></div>
      : people.length ? <div className="grid">{people.map(p => <button key={p.id} className="card" onClick={() => go('person-' + p.id)}><img src={p.photo} alt="" /><span><b>{p.name}, {p.age}</b>{p.distance}<br />{s.chats[p.id] ? 'You’re talking' : s.waves[p.id] === 'back' ? <em>Waved back</em> : s.waves[p.id] === 'in' ? <em>Waved at you</em> : s.waves[p.id] ? 'You waved' : p.mood}</span></button>)}</div>
        : <div className="empty"><h2>{used ? 'No one matches those filters' : 'No one is visible nearby right now'}</h2><p>{used ? 'Try a wider distance or fewer interests.' : 'Check again later.'}</p>{used > 0 && <button className="btn" onClick={() => filter({ far: FAR[0], likes: [] })}>Clear filters</button>}</div>}</div>
    {sheet && <Sheet title="Filters" onClose={() => setSheet(false)}><Choice label="Distance" options={[...FAR]} value={f.far} onPick={far => filter({ ...f, far })} /><h3>Into any of these</h3><Chips value={f.likes} onChange={likes => filter({ ...f, likes })} options={INTERESTS} /><button className="btn" onClick={() => setSheet(false)}>Show {people.length} {people.length === 1 ? 'person' : 'people'}</button><button className="btn ghost" onClick={() => filter({ far: FAR[0], likes: [] })}>Clear filters</button></Sheet>}</>
}

export function PersonPage({ id }: { id: string }) {
  const s = useStore(), p = personById(id), w = s.waves[id], friend = s.friends.includes(id), [menu, setMenu] = useState(false)
  if (!p || s.blocked.includes(id)) return <><Header title="" backTo="nearby" /><div className="empty"><h2>This person isn’t available</h2></div></>
  const posts = visiblePosts(s).filter(x => x.by === id), shared = p.interests.filter(x => s.me.interests.includes(x))
  return <><div className="scroll profile"><div className="hero"><img src={p.photo} alt={`${p.name}, blurred photo`} /><button className="ib" aria-label="Back" onClick={() => back('nearby')}><Icon n="back" /></button><button className="ib right" aria-label={`Options for ${p.name}`} onClick={() => setMenu(true)}><Icon n="more" /></button><div><h1>{p.name}, {p.age}</h1>{p.distance}</div></div>
    <div className="pad person"><p>{p.bio}</p><dl><div><dt>Into</dt><dd>{p.interests.join(', ')}</dd></div>{shared.length > 0 && <div><dt>You both like</dt><dd>{shared.join(', ')}</dd></div>}<div><dt>Right now</dt><dd>{p.mood}</dd></div>{bothDating(s.me.want, p.want) && <div><dt>Here for</dt><dd>{p.want}</dd></div>}</dl>
      {s.chats[id] ? <><button className="btn" onClick={() => go('chat-' + id)}>Message</button><button className="btn ghost" onClick={() => toggleFriend(id)}>{friend ? 'Remove friend' : 'Add friend'}</button></>
        : w === 'back' ? <button className="btn red" onClick={() => go('ask-' + id)}>{p.name} waved back. Continue</button>
          : w === 'in' ? <><button className="btn red" onClick={() => { waveBack(id); go('ask-' + id) }}>{p.name} waved at you. Wave back</button><button className="btn ghost" onClick={() => { passWave(id); back('nearby') }}>Pass</button><p className="mu sm mid">{p.name} won’t be told if you pass.</p></>
          : <><button className="btn" disabled={!!w} onClick={() => wave(id)}>{w ? `You waved at ${p.name}` : 'Wave'}</button><p className="mu sm mid">Chat opens only if you both wave.</p></>}</div>
    {posts.length > 0 && <section className="theirs"><h2>Posts</h2>{posts.map(x => <PostCard key={x.id} p={x} />)}</section>}</div>
    {menu && <SafetyMenu id={id} onClose={() => setMenu(false)} onGone={() => swap('nearby')} />}</>
}

export function Ask({ id }: { id: string }) {
  const s = useStore(), p = personById(id), [a, setA] = useState('')
  useEffect(() => { if (!p || s.waves[id] !== 'back') swap('nearby'); else if (s.chats[id]) swap('chat-' + id) }, [p, id, s.waves, s.chats])
  if (!p) return null
  const q = questionFor(id)
  return <><Header title={`You and ${p.name}`} backTo="nearby"><Avatar id={id} /></Header><div className="scroll pad form"><h2 className="big">{q.q}</h2><p className="mu">You both answer first, then the chat opens.</p><Choice label={q.q} options={q.options} value={a} onPick={setA} /><button className="btn" disabled={!a} onClick={() => openChat(id, a)}>See {p.name}’s answer</button></div></>
}
