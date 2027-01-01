import { useEffect, useState } from 'react'
import { INTERESTS, distance, facts, named } from './data'
import { Posts } from './Feed'
import { type Activity as Item, ago, loadNearby, nearby, passWave, readActivity, toggleFriend, useStore, waveBack } from './store'
import { Avatar, Header, Icon, back, go, nameOf } from './ui'

const WORDS: Record<Item['kind'], string> = { wave: 'waved at you', waveback: 'waved back', reply: 'replied to your post', friend: 'wants to be friends', friends: 'is now your friend' }

export function Activity() {
  const s = useStore(), [fresh] = useState(() => s.activity.filter(a => !a.read).map(a => a.id))
  useEffect(() => { readActivity() }, [s.activity])
  return <><Header title="Activity" backTo="home" /><div className="scroll">{s.activity.map(a => {
    const w = s.waves[a.who], asks = a.kind === 'wave' && w === 'in', wants = a.kind === 'friend' && s.chats[a.who]?.friend === 'in'
    return <div className="act" key={a.id}><button className="row" onClick={() => go(a.postId ? 'post-' + a.postId : s.chats[a.who] ? 'chat-' + a.who : 'person-' + a.who)}><Avatar id={a.who} /><span><b>{nameOf(a.who)}</b> {WORDS[a.kind]}<small className="mu">{ago(a.at)}</small></span>{fresh.includes(a.id) && <i className="dot" title="New" />}</button>
      {asks && <div className="pair"><button className="btn small" onClick={async () => { if (await waveBack(a.who)) go('ask-' + a.who) }}>Wave back</button><button className="btn small ghost" onClick={() => passWave(a.who)}>Pass</button></div>}{wants && <div className="pair"><button className="btn small" onClick={() => toggleFriend(a.who)}>Accept</button></div>}</div>
  })}{!s.activity.length && <div className="empty"><h2>Nothing new</h2><p>Waves and replies will show up here.</p></div>}</div></>
}

let lastSearch = ''
export function Search() {
  const s = useStore(), [q, setQ] = useState(lastSearch), [slow, setSlow] = useState(lastSearch.trim()), k = q.trim().toLowerCase(), visible = s.visibleUntil > Date.now()
  const type = (v: string) => { lastSearch = v; setQ(v) }
  useEffect(() => { const t = setTimeout(() => setSlow(q.trim()), 350); return () => clearTimeout(t) }, [q])
  useEffect(() => { if (visible) loadNearby().catch(() => { /* searches posts only */ }) }, [visible])
  const people = k && visible ? nearby(s).filter(p => p.name.toLowerCase().includes(k) || p.interests.some(i => i.toLowerCase().includes(k))) : []
  return <><form className="hd sub find" role="search" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement)?.blur() }}><button type="button" className="ib" aria-label="Back" onClick={() => { lastSearch = ''; back('home') }}><Icon n="back" /></button><input id="search" type="search" enterKeyHint="search" autoComplete="off" aria-label="Search posts and people" placeholder="Search posts and people" value={q} onChange={e => type(e.target.value)} /></form>
    <div className="scroll">{!k ? <div className="pad"><h2 className="sub-h">Interests</h2><div className="chips">{INTERESTS.map(i => <button key={i} onClick={() => type(i)}>{i}</button>)}</div></div> : <>
      {!visible && <p className="tip" style={{ margin: 16 }}>Turn on visibility in Nearby to search for people too.</p>}
      {people.length > 0 && <><h2 className="sub-h pad">People nearby</h2>{people.map(p => <button className="row" key={p.id} onClick={() => go('person-' + p.id)}><Avatar id={p.id} /><span><b>{named(p)}</b><span className="mu">{facts(distance(p), p.interests.join(', '))}</span></span></button>)}</>}
      {slow && <Posts key={slow} kind="search" arg={slow} empty={!people.length && <div className="empty"><h2>No results for “{slow}”</h2><p>Try another word or an interest.</p></div>} />}</>}</div></>
}
