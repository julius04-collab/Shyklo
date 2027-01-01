// All app state and every action. Screens only call these functions.
import { useSyncExternalStore } from 'react'
import type { Mood, Person, Post, Reply, Want } from './data'
import { blurOf, clearMedia, keep, newId, pathFor, publish, upload } from './media'
import { Problem, call, db, files, problem } from './server'
import { toast } from './toast'

export interface Me { name: string; born: string; want: Want; mood: Mood; interests: string[]; bio: string; photo?: string; blur?: string }
export interface Message { id: string; me?: boolean; at: number; kind: 'text' | 'photo' | 'video' | 'voice' | 'post' | 'later'; text?: string; path?: string; secs?: number; postId?: string; state?: 'sending' | 'failed' }
export type Friend = 'no' | 'sent' | 'in' | 'yes'
export interface Chat { answer: string; theirs?: string; messages: Message[]; last?: Message; unread: boolean; friend: Friend; seen?: number; at: number }
export interface Activity { id: number; kind: 'wave' | 'waveback' | 'reply' | 'friend' | 'friends'; who: string; at: number; postId?: string; read: boolean }
export interface Prefs { hours: number; showAge: boolean; showDistance: boolean; receipts: boolean; nMessages: boolean; nWaves: boolean; nReplies: boolean; quiet: boolean }
export interface State {
  /** new: has an account but no profile yet. setup: the database isn't ready. */
  session: 'loading' | 'out' | 'new' | 'in' | 'banned' | 'setup' | 'offline'; uid: string; email: string; me: Me; dark: boolean; hideInstall?: boolean; prefs: Prefs
  visibleUntil: number; people: Record<string, Person>; near: string[]
  /** sent: you waved. in: they waved at you. back: you both waved. */
  waves: Record<string, 'sent' | 'in' | 'back'>; pairs: Record<string, string>; chats: Record<string, Chat>; blocked: { id: string; name: string }[]; activity: Activity[]
  posts: Record<string, Post>; lists: Record<string, string[]>; ended: Record<string, boolean>; replies: Record<string, Reply[]>
}
const KEY = 'shyklo.v2'
const fresh = (): State => ({
  session: 'loading', uid: '', email: '', dark: false, visibleUntil: 0, people: {}, near: [], waves: {}, pairs: {}, chats: {}, blocked: [], activity: [], posts: {}, lists: {}, ended: {}, replies: {},
  prefs: { hours: 2, showAge: true, showDistance: true, receipts: false, nMessages: true, nWaves: true, nReplies: true, quiet: false },
  me: { name: '', born: '', want: 'Friends', mood: 'Up for talking', interests: [], bio: '' },
})
function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) { const s = { ...fresh(), ...JSON.parse(raw) } as State; for (const c of Object.values(s.chats)) for (const m of c.messages) if (m.state === 'sending') m.state = 'failed'; return s }
    const old = JSON.parse(localStorage.getItem('shyklo.v1') ?? '{}'); localStorage.removeItem('shyklo.v1')
    return { ...fresh(), dark: !!old.dark, hideInstall: old.hideInstall }
  } catch { return fresh() }
}
let state = load(), timer = 0
/** Keeps a small copy on the phone, so the app opens with something to show on a bad connection. */
function save() {
  clearTimeout(timer); timer = 0
  const s = state, all = (s.lists.all ?? []).slice(0, 30), posts = Object.fromEntries(all.flatMap(id => [id, s.posts[id]?.quote ?? '']).filter(id => s.posts[id]).map(id => [id, s.posts[id]]))
  const ids = new Set([...Object.keys(s.waves), ...s.activity.map(a => a.who), ...Object.values(posts).map(p => p.by)])
  const chats = Object.fromEntries(Object.entries(s.chats).map(([id, c]) => [id, { ...c, messages: c.messages.slice(-50) }]))
  try { localStorage.setItem(KEY, JSON.stringify({ ...s, session: s.session === 'in' ? 'in' : 'loading', near: [], ended: {}, replies: {}, posts, chats, lists: { all }, people: Object.fromEntries(Object.entries(s.people).filter(([id]) => ids.has(id))) })) } catch { /* storage full or blocked */ }
}
addEventListener('pagehide', () => { if (timer) save() })
const subs = new Set<() => void>()
function set(patch: Partial<State>) {
  state = { ...state, ...patch }
  if (!timer) timer = window.setTimeout(save, 400)
  subs.forEach(f => f())
}
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f) }, () => state)
export const personById = (id: string): Person | undefined => state.people[id]
const without = <T,>(o: Record<string, T>, id: string) => { const { [id]: _, ...rest } = o; return rest }
const meet = (list: Person[]) => ({ ...state.people, ...Object.fromEntries(list.map(p => [p.id, p])) })
/** Runs a change that already shows on screen. If the server refuses, says so and puts the truth back. */
const quietly = (work: Promise<unknown>, undo?: () => void) => work.then(() => true, e => { toast((e as Error).message); if (undo) undo(); else sync(); return false })

// ---- account ----
const home = () => location.origin + location.pathname
/** Returns true when the person has to open a link in their email first. */
export async function createAccount(email: string, password: string) {
  const { data, error } = await db.auth.signUp({ email, password, options: { emailRedirectTo: home() } })
  if (error) throw problem(error)
  if (data.user && !data.user.identities?.length) throw new Problem('user_already_exists')
  return !data.session
}
export async function logIn(email: string, password: string) { const { error } = await db.auth.signInWithPassword({ email, password }); if (error) throw problem(error) }
export async function sendReset(email: string) { const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: home() }); if (error) throw problem(error) }
export async function resendLink(email: string) { const { error } = await db.auth.resend({ type: 'signup', email, options: { emailRedirectTo: home() } }); if (error) throw problem(error) }
export async function newPassword(password: string) { const { error } = await db.auth.updateUser({ password }); if (error) throw problem(error) }
export async function logOut() {
  if (state.visibleUntil > Date.now()) await call('go_hidden').catch(() => { /* runs out by itself */ })
  await db.auth.signOut({ scope: 'local' })
}
export async function deleteAccount() {
  const list = await call<string[]>('my_files')
  for (let i = 0; i < list.length; i += 100) { const { error } = await files().remove(list.slice(i, i + 100)); if (error) throw problem(error) }
  await call('delete_me')
  await db.auth.signOut({ scope: 'local' })
}
const withPhoto = async (me: Partial<Me>, draft?: string) => draft ? { ...me, blur: await blurOf(draft), photo: await publish(draft, 'me/' + state.uid) } : me
export async function createProfile(me: Omit<Me, 'mood'>, draft?: string) { await call('save_me', { p: await withPhoto(me, draft) }); await sync() }
export async function updateProfile(me: Partial<Me>, draft?: string) {
  const old = state.me.photo, p = await withPhoto(me, draft)
  await call('save_me', { p })
  set({ me: { ...state.me, ...p } })
  if (draft && old) files().remove([old])
}
export function updateMe(me: Partial<Pick<Me, 'mood' | 'want'>>) { set({ me: { ...state.me, ...me } }); quietly(call('save_me', { p: me })) }
export const setDark = (dark: boolean) => set({ dark })
export const hideInstall = () => set({ hideInstall: true })
export function setPrefs(p: Partial<Prefs>) {
  set({ prefs: { ...state.prefs, ...p } })
  if ('showAge' in p || 'showDistance' in p || 'receipts' in p) quietly(call('save_me', { p }))
}
export function ageFrom(born: string, now = new Date()) {
  const [y, m, d] = born.split('-').map(Number)
  if (!y || !m || !d) return NaN
  const before = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)
  return now.getFullYear() - y - (before ? 1 : 0)
}

// ---- keeping up with the server ----
type Wire<T> = Omit<T, 'at'> & { at: string }
const ms = (t: string) => Date.parse(t), message = (m: Wire<Message>): Message => ({ ...m, at: ms(m.at) })
interface Synced {
  me: (Me & { id: string }) | null; prefs: Pick<Prefs, 'showAge' | 'showDistance' | 'receipts'>; until?: string; waves: State['waves']; people: Person[]; blocked: State['blocked']; activity: Wire<Activity>[]
  chats: { id: string; pair: string; answer?: string; theirs?: string; at: string; friend: Friend; seen?: string; unread: boolean; last?: Wire<Message> }[]
}
let running: Promise<void> | undefined, again = false, synced = 0
export function sync(): Promise<void> {
  if (running) { again = true; return running }
  return running = (async () => { do { again = false; await pull() } while (again) })().finally(() => { running = undefined })
}
async function pull() {
  const uid = state.uid
  if (!uid) return
  try {
    const r = await call<Synced>('sync')
    if (state.uid !== uid) return
    if (!r.me) return set({ session: 'new' })
    synced = Date.now()
    const chats: State['chats'] = {}
    for (const c of r.chats) if (c.answer) {
      const had = state.chats[c.id]
      chats[c.id] = { answer: c.answer, theirs: c.theirs ?? undefined, friend: c.friend, unread: c.unread, seen: c.seen ? ms(c.seen) : undefined, at: ms(c.at), last: had?.messages.some(m => m.state) ? had.last : c.last ? message(c.last) : undefined, messages: had?.messages ?? [] }
    }
    const { id: _, ...me } = r.me
    set({ session: 'in', me, prefs: { ...state.prefs, ...r.prefs }, visibleUntil: r.until ? ms(r.until) : 0, waves: r.waves, chats, pairs: Object.fromEntries(r.chats.map(c => [c.id, c.pair])), people: meet(r.people), blocked: r.blocked, activity: r.activity.map(a => ({ ...a, at: ms(a.at) })) })
  } catch (e) {
    const code = (e as Problem).code
    if (code === 'banned') set({ session: 'banned' })
    else if (code === 'PGRST202') set({ session: 'setup' })
    else if (state.session !== 'in') set({ session: 'offline' })
  }
}
export const retry = () => { set({ session: 'loading' }); return sync() }

let channel: ReturnType<typeof db.channel> | undefined, live = false
function listen(uid: string) {
  if (channel) db.removeChannel(channel)
  channel = undefined; live = false
  if (!uid) return
  channel = db.channel('me-' + uid).on('postgres_changes', { event: '*', schema: 'public', table: 'pings', filter: 'id=eq.' + uid }, () => { sync() }).subscribe(s => { const was = live; live = s === 'SUBSCRIBED'; if (live && !was) sync() })
}
// Catch up after the phone wakes, and keep checking while live updates can't connect.
const wake = () => { if (state.session === 'in' && document.visibilityState === 'visible' && Date.now() - synced > 4000) sync() }
document.addEventListener('visibilitychange', wake); addEventListener('online', () => state.session === 'offline' ? retry() : wake())
setInterval(() => { if (!live) wake() }, 20_000)

function enter(uid: string, email: string) {
  if (!uid) {
    listen('')
    if (state.uid) { clearMedia(); set({ ...fresh(), dark: state.dark, hideInstall: state.hideInstall, session: 'out' }) } else set({ session: 'out' })
  } else if (state.uid !== uid) { if (state.uid) clearMedia(); set({ ...fresh(), dark: state.dark, hideInstall: state.hideInstall, uid, email }); sync(); listen(uid) }
  else if (!channel) { set({ email }); sync(); listen(uid) }
}
db.auth.onAuthStateChange((event, session) => {
  // Supabase asks for no calls back into it from here, so the work waits a moment.
  setTimeout(() => {
    enter(session?.user.id ?? '', session?.user.email ?? '')
    if (event === 'PASSWORD_RECOVERY') { location.replace('#account'); toast('Choose a new password') }
  })
})

// ---- nearby ----
const where = () => new Promise<GeolocationPosition>((ok, no) => {
  if (!navigator.geolocation) return no(new Error('This browser can’t share a location.'))
  navigator.geolocation.getCurrentPosition(ok, e => no(new Error(e.code === 1 ? 'Location is blocked. Allow it for Shyklo in your browser settings, then try again.' : 'Your location couldn’t be found. Check that location is on and try again.')), { timeout: 15_000, maximumAge: 300_000 })
})
/** Only a position rounded to about 1 km leaves the phone. */
const rough = (n: number) => Math.round(n * 100) / 100
export async function becomeVisible() {
  const { coords } = await where()
  const until = await call<string>('go_visible', { lat: rough(coords.latitude), lng: rough(coords.longitude), hours: state.prefs.hours })
  set({ visibleUntil: ms(until) })
  await loadNearby()
}
export function hide() { const was = state.visibleUntil; set({ visibleUntil: 0, near: [] }); quietly(call('go_hidden'), () => set({ visibleUntil: was })) }
export async function loadNearby() { const list = await call<Person[]>('nearby'); set({ people: meet(list), near: list.map(p => p.id) }) }
export const nearby = (s: State) => s.near.flatMap(id => s.people[id] ?? [])
export async function loadPerson(id: string) { const p = await call<Person | null>('person', { who: id }); set({ people: p ? meet([p]) : without(state.people, id) }) }
export const wave = (id: string) => { set({ waves: { ...state.waves, [id]: 'sent' } }); return quietly(call('wave', { who: id }), () => set({ waves: without(state.waves, id) })) }
/** Waits for the server, because the question needs the pair it creates. */
export const waveBack = async (id: string) => { const ok = await quietly(call('wave', { who: id })); if (ok) await sync(); return ok }
export function passWave(id: string) { set({ waves: without(state.waves, id), activity: state.activity.filter(a => !(a.who === id && a.kind === 'wave')) }); quietly(call('pass', { who: id })) }
export function readActivity() { if (state.activity.some(a => !a.read)) { set({ activity: state.activity.map(a => ({ ...a, read: true })) }); call('read_activity').catch(() => { /* tried again next time */ }) } }

// ---- chats ----
const patchChat = (id: string, c: Partial<Chat>) => { const cur = state.chats[id]; if (cur) set({ chats: { ...state.chats, [id]: { ...cur, ...c } } }) }
const patchMessage = (id: string, mid: string, m: Partial<Message>) => patchChat(id, { messages: state.chats[id]?.messages.map(x => x.id === mid ? { ...x, ...m } : x) ?? [] })
export const openChat = async (id: string, a: string) => { const ok = await quietly(call('answer', { who: id, a })); if (ok) await sync(); return ok }
export async function loadChat(id: string) {
  const list = (await call<Wire<Message>[]>('chat', { who: id })).map(message), have = new Set(list.map(m => m.id))
  patchChat(id, { messages: [...list, ...(state.chats[id]?.messages ?? []).filter(m => m.state && !have.has(m.id))] })
}
// Messages leave one at a time, so they arrive in the order they were written.
let line: Promise<unknown> = Promise.resolve()
const deliver = (id: string, m: Message) => line = line.then(async () => {
  try {
    if (m.path) await upload(m.path)
    await call('send', { who: id, m: { id: m.id, kind: m.kind, text: m.text, path: m.path, secs: m.secs, postId: m.postId } })
    patchMessage(id, m.id, { state: undefined })
  } catch (e) { patchMessage(id, m.id, { state: 'failed' }); if ((e as Problem).code !== 'offline') toast((e as Error).message) }
})
export async function send(id: string, m: Pick<Message, 'kind' | 'text' | 'secs' | 'postId'>, file?: Blob) {
  const path = file && await keep(file, pathFor(`chat/${state.pairs[id]}/${state.uid}`, file)), cur = state.chats[id]
  if (!cur) return
  const full: Message = { ...m, path, id: newId(), me: true, at: Math.max(Date.now(), (cur.messages.at(-1)?.at ?? 0) + 1), state: 'sending' }
  patchChat(id, { messages: [...cur.messages, full], last: full })
  deliver(id, full)
}
export function resend(id: string, m: Message) { patchMessage(id, m.id, { state: 'sending' }); deliver(id, m) }
export function readChat(id: string) { if (state.chats[id]?.unread) { patchChat(id, { unread: false }); call('read_chat', { who: id }).catch(() => { /* tried again next time */ }) } }
export function toggleFriend(id: string) {
  const f = state.chats[id]?.friend, yes = f === 'no' || f === 'in'
  patchChat(id, { friend: f === 'in' ? 'yes' : yes ? 'sent' : 'no' })
  quietly(call('friend', { who: id, yes }))
}
export const friends = (s: State) => Object.keys(s.chats).filter(id => s.chats[id].friend === 'yes')

// ---- safety ----
const forget = (id: string): Partial<State> => ({
  waves: without(state.waves, id), chats: without(state.chats, id), people: without(state.people, id), near: state.near.filter(x => x !== id), activity: state.activity.filter(a => a.who !== id),
  lists: Object.fromEntries(Object.entries(state.lists).map(([k, l]) => [k, l.filter(p => state.posts[p]?.by !== id)])), replies: Object.fromEntries(Object.entries(state.replies).map(([k, l]) => [k, l.filter(r => r.by !== id)])),
})
const nameFor = (id: string) => state.people[id]?.name ?? 'Someone'
const shut = async (id: string, work: Promise<unknown>) => { const name = nameFor(id); await work; set({ ...forget(id), blocked: [{ id, name }, ...state.blocked.filter(b => b.id !== id)] }) }
export const block = (id: string) => shut(id, call('block', { who: id }))
export const report = (id: string, reason: string) => shut(id, call('report', { who: id, post: null, reason }))
export function unblock(id: string) { set({ blocked: state.blocked.filter(b => b.id !== id) }); quietly(call('unblock', { who: id })) }

// ---- posts ----
type Kind = 'all' | 'friends' | 'by' | 'saved' | 'one' | 'search'
interface Fed { people: Person[]; ids: string[]; posts: Wire<Post>[]; replies: Wire<Reply>[] }
export const PAGE = 30
export const listKey = (kind: Kind, arg = '') => kind + (arg && ':' + arg)
const whose = (by: string) => by === state.uid ? 'me' : by
export async function loadFeed(kind: Kind, arg = '', more = false) {
  const key = listKey(kind, arg), had = state.lists[key] ?? [], last = more && state.posts[had.at(-1) ?? '']
  const r = await call<Fed>('feed', { kind, arg: (arg === 'me' ? state.uid : arg) || null, before: last ? last.sent : null })
  set({
    people: meet(r.people), posts: { ...state.posts, ...Object.fromEntries(r.posts.map(p => [p.id, { ...p, by: whose(p.by), at: ms(p.at), sent: p.at }])) },
    lists: { ...state.lists, [key]: last ? [...new Set([...had, ...r.ids])] : r.ids }, ended: { ...state.ended, [key]: r.ids.length < PAGE },
    ...(kind === 'one' ? { replies: { ...state.replies, [arg]: r.replies.map(x => ({ ...x, by: whose(x.by), at: ms(x.at) })) } } : {}),
  })
}
export const postsIn = (s: State, key: string) => (s.lists[key] ?? []).flatMap(id => s.posts[id] ?? [])
const patchPost = (id: string, p: Partial<Post>) => { if (state.posts[id]) set({ posts: { ...state.posts, [id]: { ...state.posts[id], ...p } } }) }
const drop = (id: string) => set({ posts: without(state.posts, id), lists: Object.fromEntries(Object.entries(state.lists).map(([k, l]) => [k, l.filter(x => x !== id)])) })
export function hidePost(id: string) { drop(id); quietly(call('mark', { post: id, kind: 'hide', yes: true })) }
export async function reportPost(id: string, who: string, reason: string) { await call('report', { who, post: id, reason }); drop(id) }
export function toggleSave(id: string) { const yes = !state.posts[id]?.saved; patchPost(id, { saved: yes }); quietly(call('mark', { post: id, kind: 'save', yes }), () => patchPost(id, { saved: !yes })) }
export function toggleLike(id: string) {
  const p = state.posts[id]
  if (!p) return
  const yes = !p.liked
  patchPost(id, { liked: yes, likes: p.likes + (yes ? 1 : -1) })
  quietly(call('mark', { post: id, kind: 'like', yes }), () => patchPost(id, { liked: p.liked, likes: p.likes }))
}
export async function addPost(text: string, draft?: string, quote?: string) {
  await call('add_post', { id: newId(), text, photo: draft ? await publish(draft, 'post/' + state.uid) : null, quote: quote ?? null })
  await loadFeed('all').catch(() => { /* the feed loads again on Home */ })
}
export async function deletePost(id: string) { const photo = state.posts[id]?.photo; await call('delete_post', { id }); drop(id); if (photo) files().remove([photo]) }
export async function addReply(id: string, text: string) { await call('add_reply', { id: newId(), post: id, text }); await loadFeed('one', id) }

export function ago(at: number, now = Date.now()) {
  const m = Math.floor((now - at) / 60_000)
  if (m < 1) return 'now'
  if (m < 60) return `${m} min`
  if (m < 1440) return `${Math.floor(m / 60)} h`
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}
