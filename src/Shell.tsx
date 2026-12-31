// The frame around every screen: bottom tabs on phones, a sidebar on tablets, and a third column on desktops.
import { type ReactNode, useEffect } from 'react'
import { ago, nearby, setVisible, useStore, visiblePosts } from './store'
import { Avatar, Icon, type IconName, Logo, Mark, Toaster, go, nameOf } from './ui'

/** `wide` links appear only in the sidebar: phones reach them from the Home header. */
const LINKS: { to: string; icon: IconName; label: string; wide?: boolean }[] = [
  { to: 'home', icon: 'home', label: 'Home' }, { to: 'nearby', icon: 'near', label: 'Nearby' }, { to: 'search', icon: 'search', label: 'Search', wide: true },
  { to: 'new', icon: 'post', label: 'Post' }, { to: 'chats', icon: 'chats', label: 'Chats' }, { to: 'activity', icon: 'bell', label: 'Activity', wide: true }, { to: 'you', icon: 'you', label: 'You' },
]
const PARENT: Record<string, string> = { person: 'nearby', ask: 'nearby', chat: 'chats', repost: 'new', edit: 'you', friends: 'you', saved: 'you', prefs: 'you', account: 'you', privacy: 'you', alerts: 'you', blocked: 'you', safety: 'you', rules: 'you' }
const ROOMY = ['nearby', 'person', 'ask', 'chats', 'chat', 'allow']

export function Shell({ route, id, children }: { route: string; id: string; children: ReactNode }) {
  const s = useStore(), tab = LINKS.some(l => l.to === route) ? route : PARENT[route] ?? 'home', root = LINKS.some(l => l.to === route && !l.wide) || !PARENT[route] && !['post', 'search', 'activity', 'allow'].includes(route)
  const news: Record<string, boolean> = {
    chats: Object.values(s.chats).some(c => c.unread) || Object.keys(s.waves).some(w => s.waves[w] === 'in' || (s.waves[w] === 'back' && !s.chats[w])),
    activity: s.activity.some(a => !a.read),
  }
  // With a mouse, scrolling over the side columns still moves the middle one, like a normal page.
  useEffect(() => {
    const f = (e: WheelEvent) => { const t = e.target as Element; if (!e.ctrlKey && !t.closest('.scroll,dialog,.emoji')) document.querySelector('main .scroll')?.scrollBy(0, e.deltaY * (e.deltaMode === 1 ? 32 : 1)) }
    addEventListener('wheel', f, { passive: true })
    return () => removeEventListener('wheel', f)
  }, [])
  const roomy = ROOMY.includes(route), chat = route === 'chat' || route === 'chats'
  return <div className={'app shell' + (roomy ? ' roomy' : '')}>
    <nav className={'tabs' + (root ? '' : ' deep')} aria-label="Main"><a className="brand" href="#home" aria-label="Shyklo home"><Logo /><Mark /></a>
      {LINKS.map(l => <a key={l.to} href={'#' + l.to} className={l.wide ? 'wide' : l.to === 'new' ? 'new' : undefined} title={l.label} aria-current={tab === l.to ? 'page' : undefined}><Icon n={l.icon} /><span>{l.label}</span>{news[l.to] && <i className="dot" title="New" />}</a>)}
      <a className="mine" href="#you" aria-label="Your profile"><Avatar id="me" /><b>{s.me.name}</b></a></nav>
    {/* Chats stays mounted while switching between people on a wide screen. */}
    <main className={'page at-' + route} key={chat ? 'chats' : route + id}>{children}</main>
    {!roomy && <Side />}<Toaster /></div>
}

function Side() {
  const s = useStore(), on = s.visibleUntil > Date.now(), people = nearby(s).slice(0, 4), talk = visiblePosts(s).filter(p => p.replies.length && p.text).sort((a, b) => b.replies.length - a.replies.length).slice(0, 3)
  return <aside className="side" aria-label="Around you">
    <section><h2>Nearby</h2>{on ? <>{people.map(p => <button key={p.id} className="row" onClick={() => go('person-' + p.id)}><Avatar id={p.id} /><span><b>{p.name}, {p.age}</b><span className="mu">{p.distance} · {p.mood}</span></span></button>)}<button className="more" onClick={() => go('nearby')}>See everyone</button></>
      : <div className="say"><p>You’re hidden. Turn on visibility to see who’s around.</p><button className="btn small" onClick={() => { setVisible(true); go('nearby') }}>Become visible</button></div>}</section>
    {talk.length > 0 && <section><h2>People are replying to</h2>{talk.map(p => <button key={p.id} className="topic" onClick={() => go('post-' + p.id)}><small className="mu">{nameOf(p.by)} · {ago(p.at)}</small><span>{p.text}</span></button>)}</section>}
    <footer><a href="#safety">Staying safe</a><a href="#rules">Community rules</a><a href="#privacy">Privacy</a></footer></aside>
}
