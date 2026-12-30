import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/schibsted-grotesk'
import './styles.css'
import { Join, Login, Welcome } from './Auth'
import { ChatPage, Chats } from './Chats'
import { Home, NewPost, PostPage } from './Feed'
import { Ask, Nearby, PersonPage } from './Nearby'
import { Edit, Friends, You } from './You'
import { useStore } from './store'
import { Icon, type IconName, useRoute } from './ui'

const TABS: [string, IconName, string][] = [['home', 'home', 'Home'], ['nearby', 'near', 'Nearby'], ['new', 'post', 'Post'], ['chats', 'chats', 'Chats'], ['you', 'you', 'You']]

function App() {
  const s = useStore(), r = useRoute()
  useEffect(() => { document.documentElement.classList.toggle('dark', s.dark) }, [s.dark])
  if (!s.signedIn) return <div className="app">{r.name === 'login' ? <Login /> : r.name === 'join' ? <Join /> : <Welcome />}</div>
  const page = { nearby: <Nearby />, person: <PersonPage key={r.id} id={r.id} />, ask: <Ask key={r.id} id={r.id} />, chats: <Chats />, chat: <ChatPage key={r.id} id={r.id} />, new: <NewPost />, post: <PostPage key={r.id} id={r.id} />, you: <You />, edit: <Edit />, friends: <Friends /> }[r.name] ?? <Home />
  const tab = TABS.some(t => t[0] === r.name) ? r.name : ['welcome', 'login', 'join'].includes(r.name) ? 'home' : ''
  const news = Object.values(s.chats).some(c => c.unread) || Object.keys(s.waves).some(id => s.waves[id] === 'back' && !s.chats[id])
  return <div className="app"><main className="page" key={r.name + r.id}>{page}</main>
    {tab && <nav className="tabs" aria-label="Main">{TABS.map(([to, icon, label]) => <a key={to} href={'#' + to} aria-current={tab === to ? 'page' : undefined}><Icon n={icon} />{label}{to === 'chats' && news && <i className="dot" title="New" />}</a>)}</nav>}</div>
}
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { /* works online without it */ })
