import { useEffect, useState } from 'react'
import { personById, questionFor } from './data'
import { bothDating, nearby, openChat, setVisible, toggleFriend, useStore, wave } from './store'
import { SafetyMenu } from './Safety'
import { Avatar, Choice, Header, Icon, Switch, back, go, swap } from './ui'

export function Nearby() {
  const s = useStore(), [now, setNow] = useState(Date.now()), [note, setNote] = useState(''), on = s.visibleUntil > now
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t) }, [])
  const toggle = () => {
    setNote(''); setVisible(!on); setNow(Date.now())
    // The position isn't kept or sent yet: the server will store only an approximate area.
    if (!on) navigator.geolocation?.getCurrentPosition(() => setNote('Location is working. These are sample people until Shyklo is live.'), () => setNote('Location is off or blocked. You’re seeing sample people for now.'), { timeout: 10_000, maximumAge: 300_000 })
  }
  const people = nearby(s)
  return <><Header title="Nearby" /><div className="scroll pad"><Switch on={on} onChange={toggle} title={on ? 'You are visible' : 'You are hidden'} note={on ? `Turns off at ${new Date(s.visibleUntil).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Turn on to see and be seen'} />
    {on && note && <p className="tip" role="status">{note}</p>}
    {!on ? <div className="empty"><h2>Only visible people can look around</h2><p>Others see your first name, age, blurred photo and a rough distance. Never your exact location.</p><button className="btn" onClick={toggle}>Become visible for 2 hours</button></div>
      : people.length ? <div className="grid">{people.map(p => <button key={p.id} className="card" onClick={() => go('person-' + p.id)}><img src={p.photo} alt="" /><span><b>{p.name}, {p.age}</b>{p.distance}<br />{s.chats[p.id] ? 'You’re talking' : s.waves[p.id] === 'back' ? <em>Waved back</em> : s.waves[p.id] ? 'You waved' : p.mood}</span></button>)}</div>
        : <div className="empty"><h2>No one is visible nearby right now</h2><p>Check again later.</p></div>}</div></>
}

export function PersonPage({ id }: { id: string }) {
  const s = useStore(), p = personById(id), w = s.waves[id], friend = s.friends.includes(id), [menu, setMenu] = useState(false)
  if (!p || s.blocked.includes(id)) return <><Header title="" backTo="nearby" /><div className="empty"><h2>This person isn’t available</h2></div></>
  const shared = p.interests.filter(x => s.me.interests.includes(x))
  return <><div className="scroll"><div className="hero"><img src={p.photo} alt={`${p.name}, blurred photo`} /><button className="ib" aria-label="Back" onClick={() => back('nearby')}><Icon n="back" /></button><button className="ib right" aria-label={`Options for ${p.name}`} onClick={() => setMenu(true)}><Icon n="more" /></button><div><h1>{p.name}, {p.age}</h1>{p.distance}</div></div>
    <div className="pad person"><p>{p.bio}</p><dl><div><dt>Into</dt><dd>{p.interests.join(', ')}</dd></div>{shared.length > 0 && <div><dt>You both like</dt><dd>{shared.join(', ')}</dd></div>}<div><dt>Right now</dt><dd>{p.mood}</dd></div>{bothDating(s.me.want, p.want) && <div><dt>Here for</dt><dd>{p.want}</dd></div>}</dl>
      {s.chats[id] ? <><button className="btn" onClick={() => go('chat-' + id)}>Message</button><button className="btn ghost" onClick={() => toggleFriend(id)}>{friend ? 'Remove friend' : 'Add friend'}</button></>
        : w === 'back' ? <button className="btn red" onClick={() => go('ask-' + id)}>{p.name} waved back. Continue</button>
          : <><button className="btn" disabled={!!w} onClick={() => wave(id)}>{w ? `You waved at ${p.name}` : 'Wave'}</button><p className="mu sm mid">Chat opens only if you both wave.</p></>}</div></div>
    {menu && <SafetyMenu id={id} onClose={() => setMenu(false)} onGone={() => swap('nearby')} />}</>
}

export function Ask({ id }: { id: string }) {
  const s = useStore(), p = personById(id), [a, setA] = useState('')
  useEffect(() => { if (!p || s.waves[id] !== 'back') swap('nearby'); else if (s.chats[id]) swap('chat-' + id) }, [p, id, s.waves, s.chats])
  if (!p) return null
  const q = questionFor(id)
  return <><Header title={`You and ${p.name}`} backTo="nearby"><Avatar id={id} /></Header><div className="scroll pad form"><h2 className="big">{q.q}</h2><p className="mu">You both answer first, then the chat opens.</p><Choice label={q.q} options={q.options} value={a} onPick={setA} /><button className="btn" disabled={!a} onClick={() => openChat(id, a)}>See {p.name}’s answer</button></div></>
}
