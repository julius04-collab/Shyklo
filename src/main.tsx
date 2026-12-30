import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/schibsted-grotesk'
import './styles.css'
import { Activity, Search } from './Discover'
import { Allow, Forgot, Join, Login, Welcome, remember } from './Auth'
import { ChatPage, Chats } from './Chats'
import { Home, NewPost, PostPage } from './Feed'
import { Ask, Nearby, PersonPage } from './Nearby'
import { Account, Blocked, NotificationSettings, Privacy, Rules, SafetyTips, Settings } from './Settings'
import { Edit, Friends, Saved, You } from './You'
import { embedded } from './install'
import { useStore } from './store'
import { Icon, type IconName, Toaster, useRoute } from './ui'

const TABS: [string, IconName, string][] = [['home', 'home', 'Home'], ['nearby', 'near', 'Nearby'], ['new', 'post', 'Post'], ['chats', 'chats', 'Chats'], ['you', 'you', 'You']]

function App() {
  const s = useStore(), r = useRoute()
  useEffect(() => { document.documentElement.classList.toggle('dark', s.dark) }, [s.dark])
  if (!s.signedIn) remember(r.name + '-' + r.id)
  if (!s.signedIn) return <div className="app">{r.name === 'login' ? <Login /> : r.name === 'join' ? <Join /> : r.name === 'forgot' ? <Forgot /> : <Welcome />}</div>
  const page = { nearby: <Nearby />, person: <PersonPage key={r.id} id={r.id} />, ask: <Ask key={r.id} id={r.id} />, chats: <Chats />, chat: <ChatPage key={r.id} id={r.id} />, new: <NewPost />, repost: <NewPost quote={r.id} />, activity: <Activity />, search: <Search />, allow: <Allow />, saved: <Saved />, post: <PostPage key={r.id} id={r.id} />, you: <You />, edit: <Edit />, friends: <Friends />,
    prefs: <Settings />, account: <Account />, privacy: <Privacy />, alerts: <NotificationSettings />, blocked: <Blocked />, safety: <SafetyTips />, rules: <Rules /> }[r.name] ?? <Home />
  const tab = TABS.some(t => t[0] === r.name) ? r.name : ['welcome', 'login', 'join', 'forgot'].includes(r.name) ? 'home' : ''
  const news = Object.values(s.chats).some(c => c.unread) || Object.keys(s.waves).some(id => s.waves[id] === 'in' || (s.waves[id] === 'back' && !s.chats[id]))
  return <div className="app"><main className="page" key={r.name + r.id}>{page}</main>
    {tab && <nav className="tabs" aria-label="Main">{TABS.map(([to, icon, label]) => <a key={to} href={'#' + to} aria-current={tab === to ? 'page' : undefined}><Icon n={icon} />{label}{to === 'chats' && news && <i className="dot" title="New" />}</a>)}</nav>}<Toaster /></div>
}
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && !embedded && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { /* works online without it */ })
