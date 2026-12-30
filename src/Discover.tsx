import { useEffect, useState } from 'react'
import { INTERESTS } from './data'
import { PostCard } from './Feed'
import { type Activity as Item, ago, nearby, passWave, readActivity, useStore, visiblePosts, waveBack } from './store'
import { Avatar, Header, Icon, back, go, nameOf } from './ui'

const WORDS: Record<Item['kind'], string> = { wave: 'waved at you', waveback: 'waved back', post: 'shared a post near you' }

export function Activity() {
  const s = useStore(), [fresh] = useState(() => s.activity.filter(a => !a.read).map(a => a.id))
  useEffect(() => { readActivity() }, [s.activity])
  return <><Header title="Activity" backTo="home" /><div className="scroll">{s.activity.map(a => {
    const w = s.waves[a.who], asks = a.kind === 'wave' && w === 'in'
    return <div className="act" key={a.id}><button className="row" onClick={() => go(a.postId ? 'post-' + a.postId : s.chats[a.who] ? 'chat-' + a.who : 'person-' + a.who)}><Avatar id={a.who} /><span><b>{nameOf(a.who)}</b> {WORDS[a.kind]}<small className="mu">{ago(a.at)}</small></span>{fresh.includes(a.id) && <i className="dot" title="New" />}</button>
      {asks && <div className="pair"><button className="btn small" onClick={() => { waveBack(a.who); go('ask-' + a.who) }}>Wave back</button><button className="btn small ghost" onClick={() => passWave(a.who)}>Pass</button></div>}</div>
  })}{!s.activity.length && <div className="empty"><h2>Nothing new</h2><p>Waves and replies will show up here.</p></div>}</div></>
}

let lastSearch = ''
export function Search() {
  const s = useStore(), [q, setQ] = useState(lastSearch), k = q.trim().toLowerCase(), visible = s.visibleUntil > Date.now()
  const type = (v: string) => { lastSearch = v; setQ(v) }
  const people = k && visible ? nearby(s).filter(p => p.name.toLowerCase().includes(k) || p.interests.some(i => i.toLowerCase().includes(k))) : []
  const posts = k ? visiblePosts(s).filter(p => p.text.toLowerCase().includes(k) || (p.by !== 'me' && nameOf(p.by).toLowerCase().includes(k))) : []
  return <><form className="hd sub find" role="search" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement)?.blur() }}><button type="button" className="ib" aria-label="Back" onClick={() => { lastSearch = ''; back('home') }}><Icon n="back" /></button><input id="search" type="search" enterKeyHint="search" autoComplete="off" aria-label="Search posts and people" placeholder="Search posts and people" value={q} onChange={e => type(e.target.value)} /></form>
    <div className="scroll">{!k ? <div className="pad"><h2 className="sub-h">Interests</h2><div className="chips">{INTERESTS.map(i => <button key={i} onClick={() => type(i)}>{i}</button>)}</div></div> : <>
      {!visible && <p className="tip" style={{ margin: 16 }}>Turn on visibility in Nearby to search for people too.</p>}
      {people.length > 0 && <><h2 className="sub-h pad">People nearby</h2>{people.map(p => <button className="row" key={p.id} onClick={() => go('person-' + p.id)}><Avatar id={p.id} /><span><b>{p.name}, {p.age}</b><span className="mu">{p.distance} · {p.interests.join(', ')}</span></span></button>)}</>}
      {posts.length > 0 && <><h2 className="sub-h pad">Posts</h2>{posts.map(p => <PostCard key={p.id} p={p} />)}</>}
      {!people.length && !posts.length && <div className="empty"><h2>No results for “{q.trim()}”</h2><p>Try another word or an interest.</p></div>}</>}</div></>
}
