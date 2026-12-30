// All app state and every action. Screens only call these functions, so connecting
// Supabase means changing this file, not the screens.
import { useSyncExternalStore } from 'react'
import { type Mood, type Person, type Post, type Want, PEOPLE, personById, sampleAnswer, samplePosts } from './data'
import { clearMedia, newId } from './media'

export interface Me { name: string; born: string; want: Want; mood: Mood; interests: string[]; bio: string; photoId?: string }
export interface Message { id: string; me?: boolean; note?: boolean; at: number; text?: string; kind?: 'photo' | 'video' | 'voice'; mediaId?: string; secs?: number }
export interface Chat { answer: string; theirs: string; messages: Message[]; unread?: boolean; paused?: boolean }
export interface Report { who: string; reason: string; at: number }
export interface State {
  signedIn: boolean; me: Me; dark: boolean; visibleUntil: number
  waves: Record<string, 'sent' | 'back'>; chats: Record<string, Chat>; friends: string[]; blocked: string[]; reports: Report[]
  posts: Post[]; liked: string[]; hideInstall?: boolean
}
const KEY = 'shyklo.v1'
export const VISIBLE_MS = 2 * 60 * 60 * 1000
const fresh = (): State => ({
  signedIn: false, dark: false, visibleUntil: 0, waves: {}, chats: {}, friends: [], blocked: [], reports: [], liked: [], posts: samplePosts(Date.now()),
  me: { name: 'You', born: '', want: 'Friends', mood: 'Up for talking', interests: [], bio: '' },
})
function load(): State {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...fresh(), ...JSON.parse(raw) } } catch { /* start fresh */ }
  return fresh()
}
let state = load()
// A wave that was waiting for its sample reply when the app closed.
for (const id of Object.keys(state.waves)) if (state.waves[id] === 'sent' && personById(id)?.wavesBack) state.waves[id] = 'back'
const subs = new Set<() => void>()
function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full or blocked */ }
  subs.forEach(f => f())
}
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => state)

// ---- account ----
export const logIn = () => set({ signedIn: true })
export const signUp = (me: Partial<Me>) => set({ signedIn: true, me: { ...state.me, ...me } })
export const logOut = () => set({ signedIn: false, visibleUntil: 0 })
export const updateMe = (me: Partial<Me>) => set({ me: { ...state.me, ...me } })
export const setDark = (dark: boolean) => set({ dark })
export const hideInstall = () => set({ hideInstall: true })
export async function eraseAll() { await clearMedia(); set({ ...fresh(), hideInstall: false }) }
export function ageFrom(born: string, now = new Date()) {
  const [y, m, d] = born.split('-').map(Number)
  if (!y || !m || !d) return NaN
  const before = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)
  return now.getFullYear() - y - (before ? 1 : 0)
}

// ---- nearby ----
export const setVisible = (on: boolean) => set({ visibleUntil: on ? Date.now() + VISIBLE_MS : 0 })
const friendly = (w: Want) => w !== 'Dating', dating = (w: Want) => w !== 'Friends'
/** Two people can see each other only if they share at least one thing they are here for. */
export const compatible = (a: Want, b: Want) => (friendly(a) && friendly(b)) || (dating(a) && dating(b))
export const bothDating = (a: Want, b: Want) => dating(a) && dating(b)
export const nearby = (s: State): Person[] => PEOPLE.filter(p => !s.blocked.includes(p.id) && compatible(s.me.want, p.want))
export function wave(id: string) {
  set({ waves: { ...state.waves, [id]: 'sent' } })
  if (personById(id)?.wavesBack) setTimeout(() => { if (state.waves[id] === 'sent') set({ waves: { ...state.waves, [id]: 'back' } }) }, 1800)
}

// ---- chats ----
const patchChat = (id: string, c: Partial<Chat>) => { const cur = state.chats[id]; if (cur) set({ chats: { ...state.chats, [id]: { ...cur, ...c } } }) }
const push = (id: string, m: Omit<Message, 'id' | 'at'>, c: Partial<Chat> = {}) => {
  const cur = state.chats[id]
  if (cur) patchChat(id, { messages: [...cur.messages, { ...m, id: newId(), at: Date.now() }], ...c })
}
export const openChat = (id: string, answer: string) => {
  if (!state.chats[id]) set({ chats: { ...state.chats, [id]: { answer, theirs: sampleAnswer(id), messages: [] } } })
}
export function send(id: string, m: Pick<Message, 'text' | 'kind' | 'mediaId' | 'secs'>) {
  const first = !state.chats[id]?.messages.some(x => x.me)
  push(id, { ...m, me: true }, { paused: false })
  if (first) setTimeout(() => push(id, { text: 'I’m a sample account, so this is my only reply. Real people can answer once Shyklo is live.' }, { unread: true }), 1500)
}
export const readChat = (id: string) => { if (state.chats[id]?.unread) patchChat(id, { unread: false }) }
export const pauseChat = (id: string) => push(id, { note: true, text: `${personById(id)?.name} can see that you’ll reply later` }, { paused: true })
export const toggleFriend = (id: string) => set({ friends: state.friends.includes(id) ? state.friends.filter(x => x !== id) : [...state.friends, id] })

// ---- safety ----
export function block(id: string) {
  const { [id]: _w, ...waves } = state.waves, { [id]: _c, ...chats } = state.chats
  set({ blocked: [...new Set([...state.blocked, id])], friends: state.friends.filter(x => x !== id), waves, chats })
}
export const unblock = (id: string) => set({ blocked: state.blocked.filter(x => x !== id) })
export function report(who: string, reason: string) { set({ reports: [...state.reports, { who, reason, at: Date.now() }] }); block(who) }

// ---- posts ----
export const addPost = (text: string, mediaId?: string) => set({ posts: [{ id: newId(), by: 'me', text, mediaId, at: Date.now(), likes: 0, replies: [] }, ...state.posts] })
export const deletePost = (id: string) => set({ posts: state.posts.filter(p => p.id !== id) })
export const toggleLike = (id: string) => set({ liked: state.liked.includes(id) ? state.liked.filter(x => x !== id) : [...state.liked, id] })
export const addReply = (id: string, text: string) => set({ posts: state.posts.map(p => p.id === id ? { ...p, replies: [...p.replies, { id: newId(), by: 'me', text, at: Date.now() }] } : p) })

export function ago(at: number, now = Date.now()) {
  const m = Math.floor((now - at) / 60_000)
  if (m < 1) return 'now'
  if (m < 60) return `${m} min`
  if (m < 1440) return `${Math.floor(m / 60)} h`
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
