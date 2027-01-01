import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/schibsted-grotesk'
import './styles.css'
import { Activity, Search } from './Discover'
import { Allow, AuthArt, Forgot, Gate, Join, Login, Profile, Welcome, remember } from './Auth'
import { ChatDesk, ChatPage, Chats } from './Chats'
import { Home, NewPost, PostPage } from './Feed'
import { Ask, Nearby, PersonPage } from './Nearby'
import { Account, Blocked, NotificationSettings, Privacy, Rules, SafetyTips, Settings } from './Settings'
import { Edit, Friends, Saved, You } from './You'
import { embedded } from './install'
import { useStore } from './store'
import { Shell } from './Shell'
import { useRoute, useWide } from './ui'

function App() {
  const s = useStore(), r = useRoute(), wide = useWide()
  useEffect(() => { document.documentElement.classList.toggle('dark', s.dark) }, [s.dark])
  if (s.session !== 'in') remember(r.name + '-' + r.id)
  if (s.session === 'new') return <div className="app gate"><AuthArt /><Profile /></div>
  if (s.session !== 'in' && s.session !== 'out') return <div className="app gate"><Gate state={s.session} /></div>
  if (s.session === 'out') {
    const form = r.name === 'login' ? <Login /> : r.name === 'join' ? <Join /> : r.name === 'forgot' ? <Forgot /> : null
    return <div className="app gate">{form ? <><AuthArt />{form}</> : <Welcome />}</div>
  }
  const page = { nearby: <Nearby />, person: <PersonPage key={r.id} id={r.id} />, ask: <Ask key={r.id} id={r.id} />, chats: wide ? <ChatDesk /> : <Chats />, chat: wide ? <ChatDesk id={r.id} /> : <ChatPage key={r.id} id={r.id} />, new: <NewPost />, repost: <NewPost quote={r.id} />, activity: <Activity />, search: <Search />, allow: <Allow />, saved: <Saved />, post: <PostPage key={r.id} id={r.id} />, you: <You />, edit: <Edit />, friends: <Friends />,
    prefs: <Settings />, account: <Account />, privacy: <Privacy />, alerts: <NotificationSettings />, blocked: <Blocked />, safety: <SafetyTips />, rules: <Rules /> }[r.name] ?? <Home />
  return <Shell route={r.name} id={r.id}>{page}</Shell>
}
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && !embedded && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => { /* works online without it */ })
