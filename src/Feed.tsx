import { type FormEvent, type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import type { Post } from './data'
import { InstallBanner, embedded } from './install'
import { keep, shrinkPhoto, useMedia } from './media'
import { REASONS } from './Safety'
import { addPost, addReply, ago, deletePost, friends, hidePost, listKey, loadFeed, postsIn, reportPost, send, toggleLike, toggleSave, useStore } from './store'
import { Avatar, Choice, Header, Icon, Logo, Pick, Sheet, go, nameOf, swap, toast, useBusy } from './ui'

const Who = ({ id }: { id: string }) => <button aria-label={id === 'me' ? 'Open your profile' : `Open ${nameOf(id)}’s profile`} onClick={() => go(id === 'me' ? 'you' : 'person-' + id)}><Avatar id={id} /></button>

export function Viewer({ src, onClose }: { src: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} className="viewer" aria-label="Photo" onCancel={e => { e.preventDefault(); onClose() }} onClick={onClose}><button className="ib" aria-label="Close photo" onClick={onClose}><Icon n="close" /></button><img src={src} alt="" /></dialog>
}

/** A small, read-only copy of a post, used in reposts and chats. */
export function SharedPost({ id, open = true }: { id?: string; open?: boolean }) {
  const s = useStore(), p = s.posts[id ?? ''], img = useMedia(p?.photo), [tried, setTried] = useState(!id)
  useEffect(() => { if (id && !p && !tried) loadFeed('one', id).catch(() => { /* says so below */ }).finally(() => setTried(true)) }, [id, p, tried])
  if (!p) return <div className="quote mu">{tried ? 'This post isn’t available' : 'Loading post'}</div>
  const body = <><span><b>{nameOf(p.by)}</b> <small className="mu">{ago(p.at)}</small></span>{p.text && <span>{p.text}</span>}{img && <img src={img} alt={`Photo posted by ${nameOf(p.by)}`} />}</>
  return open ? <button className="quote" onClick={() => go('post-' + p.id)}>{body}</button> : <div className="quote">{body}</div>
}

function ShareSheet({ p, onClose }: { p: Post; onClose: () => void }) {
  const s = useStore(), people = Object.keys(s.chats), url = location.origin + location.pathname + '#post-' + p.id
  const copy = async () => { onClose(); try { await navigator.clipboard.writeText(url); toast('Link copied') } catch { toast('Your browser blocked copying') } }
  const other = async () => { onClose(); try { await navigator.share({ title: 'Shyklo', text: p.text, url }) } catch { /* closed without sharing */ } }
  return <Sheet title="Share post" onClose={onClose}>
    {people.length > 0 ? <div className="people">{people.map(id => <button key={id} aria-label={`Send to ${nameOf(id)}`} onClick={() => { send(id, { kind: 'post', postId: p.id }); onClose(); toast(`Sent to ${nameOf(id)}`) }}><Avatar id={id} />{nameOf(id)}</button>)}</div>
      : <p className="mu">People you’re chatting with will show up here.</p>}
    <div className="menu icons"><button onClick={() => { onClose(); go('repost-' + p.id) }}><Icon n="repost" />Repost to your feed</button>
      {!embedded && <button onClick={copy}><Icon n="link" />Copy link</button>}{!embedded && 'share' in navigator && <button onClick={other}><Icon n="share" />Share to WhatsApp and other apps</button>}</div>
    {!embedded && <p className="mu sm">People need a Shyklo account to open the link.</p>}
  </Sheet>
}

function PostMenu({ p, onClose, onGone }: { p: Post; onClose: () => void; onGone: () => void }) {
  const [view, setView] = useState<'menu' | 'report' | 'delete'>('menu'), [why, setWhy] = useState(''), saved = p.saved, { busy, err, run } = useBusy(), bad = err && <p className="err" role="alert">{err}</p>
  if (view === 'delete') return <Sheet title="Delete this post?" onClose={onClose}><p>It can’t be undone.</p>{bad}<button className="btn danger" disabled={busy} onClick={() => run(async () => { await deletePost(p.id); toast('Post deleted'); onGone() })}>Delete post</button><button className="btn ghost" onClick={onClose}>Cancel</button></Sheet>
  if (view === 'report') return <Sheet title="Report post" onClose={onClose}><p className="mu">We’ll look at it, and you won’t see it again. {nameOf(p.by)} won’t be told.</p><Choice label="Reason" options={REASONS} value={why} onPick={setWhy} />{bad}<button className="btn danger" disabled={!why || busy} onClick={() => run(async () => { await reportPost(p.id, p.by, why); toast('Post reported'); onGone() })}>Report post</button></Sheet>
  return <Sheet title="Post" onClose={onClose}><div className="menu"><button onClick={() => { toggleSave(p.id); onClose(); toast(saved ? 'Removed from saved' : 'Post saved') }}>{saved ? 'Remove from saved' : 'Save post'}</button>
    {p.by === 'me' ? <button className="bad" onClick={() => setView('delete')}>Delete post</button> : <><button onClick={() => { hidePost(p.id); toast('Post hidden'); onGone() }}>Hide post</button><button className="bad" onClick={() => setView('report')}>Report post</button></>}</div></Sheet>
}

export function PostCard({ p, full }: { p: Post; full?: boolean }) {
  const img = useMedia(p.photo)
  const [sheet, setSheet] = useState<'share' | 'menu' | 'photo'>(), close = () => setSheet(undefined)
  // The whole post opens it; the reply button does the same for keyboards and screen readers.
  const open = (e: MouseEvent) => { if (!full && !(e.target as Element).closest('button,a,dialog') && !getSelection()?.toString()) go('post-' + p.id) }
  return <><article className={'post' + (full ? '' : ' tap')} onClick={open}><Who id={p.by} /><div>
    <header><span><b>{nameOf(p.by)}</b> <span className="mu sm">{ago(p.at)}</span></span><button className="dots" aria-label="Post options" onClick={() => setSheet('menu')}><Icon n="more" /></button></header>
    {p.text && <p>{p.text}</p>}
    {p.photo && (full ? <button className="zoom" aria-label="Open photo" onClick={() => setSheet('photo')}><img className={'pic full' + (img ? '' : ' wait')} src={img} alt={`Photo posted by ${nameOf(p.by)}`} /></button>   : <img className={'pic' + (img ? '' : ' wait')} src={img} alt={`Photo posted by ${nameOf(p.by)}`} />)}
    {p.quoted && <SharedPost id={p.quote} />}
    <footer><button aria-pressed={p.liked} aria-label={`Like, ${p.likes}`} onClick={() => toggleLike(p.id)}><Icon n="like" />{p.likes}</button>
      <button aria-label={`Replies, ${p.count}`} onClick={() => full ? document.getElementById('reply')?.focus() : go('post-' + p.id)}><Icon n="reply" />{p.count}</button>
      <button aria-label="Share post" onClick={() => setSheet('share')}><Icon n="share" />Share</button></footer>
  </div></article>
    {sheet === 'share' && <ShareSheet p={p} onClose={close} />}{sheet === 'menu' && <PostMenu p={p} onClose={close} onGone={() => { close(); if (full) swap('home') }} />}{sheet === 'photo' && img && <Viewer src={img} onClose={close} />}</>
}

/** A list of posts that loads itself, and older ones when asked. */
export function Posts({ kind, arg, title, empty }: { kind: Parameters<typeof loadFeed>[0]; arg?: string; title?: string; empty?: ReactNode }) {
  const s = useStore(), key = listKey(kind, arg), posts = postsIn(s, key), { busy, err, run } = useBusy(), load = (more = false) => run(() => loadFeed(kind, arg, more))
  useEffect(() => { load() }, [key])
  return <>{title && posts.length > 0 && <h2>{title}</h2>}{posts.map(p => <PostCard key={p.id} p={p} />)}
    {err && !posts.length ? <div className="empty"><p role="alert">{err}</p><button className="btn" onClick={() => load()}>Try again</button></div> : !posts.length && (s.lists[key] && !busy ? empty : !title && <p className="mu mid pad" role="status">Loading</p>)}
    {posts.length > 0 && s.ended[key] === false && <div className="pad"><button className="btn ghost" disabled={busy} onClick={() => load(true)}>{busy ? 'Loading' : 'Show older posts'}</button></div>}</>
}

// Remembered so going back from a post returns to the same place in the feed.
let lastTab = 0, lastTop = 0
export function Home() {
  const s = useStore(), [tab, setTab] = useState(lastTab), list = useRef<HTMLDivElement>(null), news = s.activity.some(a => !a.read)
  useEffect(() => { list.current!.scrollTop = lastTop }, [])
  const pick = (i: number) => { lastTab = i; lastTop = 0; setTab(i); list.current!.scrollTop = 0 }
  return <><header className="hd"><h1><Logo /></h1><button className="ib" aria-label="Search" onClick={() => go('search')}><Icon n="search" /></button><button className="ib" aria-label={news ? 'Activity, new' : 'Activity'} onClick={() => go('activity')}><Icon n="bell" />{news && <i className="dot" />}</button></header>
    <div className="seg">{['Everyone', 'Friends'].map((t, i) => <button key={t} aria-pressed={tab === i} onClick={() => pick(i)}>{t}</button>)}</div>
    <div className="scroll" ref={list} onScroll={e => { lastTop = e.currentTarget.scrollTop }}><InstallBanner />{tab === 0 ? <Posts key="all" kind="all" empty={<div className="empty"><h2>No posts yet</h2><p>Be the first to say something. It doesn’t have to be clever.</p><button className="btn" onClick={() => go('new')}>Write a post</button></div>} />
      : <Posts key="friends" kind="friends" empty={<div className="empty"><h2>{friends(s).length ? 'Your friends haven’t posted yet' : 'No friends here yet'}</h2><p>{friends(s).length ? 'Their posts will show up here.' : 'Wave at someone nearby. Once you’re talking, you can add them as a friend.'}</p>{!friends(s).length && <button className="btn" onClick={() => go('nearby')}>See who’s nearby</button>}</div>} />}</div></>
}

export function PostPage({ id }: { id: string }) {
  const s = useStore(), p = s.posts[id], [text, setText] = useState(''), [loaded, setLoaded] = useState(false), replies = s.replies[id], { busy, run } = useBusy()
  useEffect(() => { loadFeed('one', id).catch(() => { /* shows what it has */ }).finally(() => setLoaded(true)) }, [id])
  const submit = (e: FormEvent) => { e.preventDefault(); if (text.trim()) run(async () => { try { await addReply(id, text.trim()); setText('') } catch (x) { toast((x as Error).message) } }) }
  if (!p) return <><Header title="Post" backTo="home" />{loaded ? <div className="empty"><h2>This post isn’t available</h2><button className="btn" onClick={() => swap('home')}>Go to Home</button></div> : <p className="mu mid pad" role="status">Loading</p>}</>
  return <><Header title="Post" backTo="home" /><div className="scroll"><PostCard p={p} full />
    {replies?.map(r => <article className="post" key={r.id}><Who id={r.by} /><div className="reply"><b>{nameOf(r.by)}</b> <span className="mu sm">{ago(r.at)}</span><p>{r.text}</p></div></article>)}{!replies?.length && loaded && <p className="mu mid pad" style={{ paddingTop: 24 }}>No replies yet</p>}</div>
    <form className="bar" onSubmit={submit}><input id="reply" aria-label="Write a reply" placeholder="Reply" value={text} maxLength={400} autoComplete="off" onChange={e => setText(e.target.value)} /><button className="ib" aria-label="Send reply" disabled={!text.trim() || busy}><Icon n="send" /></button></form></>
}

export function NewPost({ quote }: { quote?: string }) {
  const [text, setText] = useState(''), [draft, setDraft] = useState<string>(), { busy, err, run } = useBusy(), img = useMedia(draft)
  const pick = (f: File) => run(async () => setDraft(await keep(await shrinkPhoto(f))))
  const submit = (e: FormEvent) => { e.preventDefault(); run(async () => { await addPost(text.trim(), draft, quote); lastTab = 0; lastTop = 0; swap('home'); toast(quote ? 'Reposted' : 'Posted') }) }
  return <form className="fill" onSubmit={submit}>
    <Header title={quote ? 'Repost' : 'New post'} backTo={quote && 'home'}><button className="btn small" disabled={busy || (!text.trim() && !draft && !quote)}>{busy ? 'Posting' : quote ? 'Repost' : 'Post'}</button></Header>
    <div className="scroll pad compose"><Avatar id="me" /><div><textarea id="post" aria-label="Write a post" placeholder={quote ? 'Add a thought, or leave it blank' : 'What’s on your mind?'} maxLength={500} rows={quote ? 2 : 5} value={text} onChange={e => setText(e.target.value)} />
      {draft && <div className="attached"><img src={img} alt="Photo to post" /><button type="button" className="ib" aria-label="Remove photo" onClick={() => setDraft(undefined)}><Icon n="close" /></button></div>}{quote && <SharedPost id={quote} open={false} />}{err && <p className="err" role="alert">{err}</p>}</div></div>
    <div className="tools">{quote ? <span /> : <Pick accept="image/*" onFile={pick} label="Add a photo"><Icon n="photo" /></Pick>}<span className="mu sm">{500 - text.length} left</span></div></form>
}
