import { type FormEvent, useState } from 'react'
import type { Post } from './data'
import { personById } from './data'
import { InstallBanner } from './install'
import { saveMedia, shrinkPhoto, useMedia } from './media'
import { addPost, addReply, ago, deletePost, toggleLike, useStore } from './store'
import { Avatar, Header, Icon, Logo, Pick, go, nameOf, swap } from './ui'

const Who = ({ id }: { id: string }) => id === 'me' ? <Avatar id="me" /> : <button aria-label={`Open ${nameOf(id)}’s profile`} onClick={() => go('person-' + id)}><Avatar id={id} /></button>

function PostCard({ p, full }: { p: Post; full?: boolean }) {
  const s = useStore(), liked = s.liked.includes(p.id), own = useMedia(p.mediaId), img = p.image ?? own, replies = p.replies.filter(r => !s.blocked.includes(r.by))
  return <article className="post"><Who id={p.by} /><div>
    <header><b>{nameOf(p.by)}</b> <span className="mu sm">{ago(p.at)}{personById(p.by) && ' · ' + personById(p.by)!.distance}</span></header>
    {p.text && <p>{p.text}</p>}{(img || p.mediaId) && <img className={'pic' + (full ? ' full' : '')} src={img} alt={`Photo posted by ${nameOf(p.by)}`} />}
    <footer><button aria-pressed={liked} aria-label={`Like, ${p.likes + +liked}`} onClick={() => toggleLike(p.id)}><Icon n="like" />{p.likes + +liked}</button>
      <button aria-label={`Replies, ${replies.length}`} disabled={full} onClick={() => go('post-' + p.id)}><Icon n="reply" />{replies.length}</button>
      {p.by === 'me' && <button aria-label="Delete post" onClick={() => { deletePost(p.id); if (full) swap('home') }}><Icon n="bin" /></button>}</footer>
  </div></article>
}

export function Home() {
  const s = useStore(), [tab, setTab] = useState(0)
  const posts = s.posts.filter(p => !s.blocked.includes(p.by) && (tab === 0 || p.by === 'me' || s.friends.includes(p.by)))
  return <><header className="hd"><h1><Logo /></h1></header>
    <div className="seg">{['Near you', 'Friends'].map((t, i) => <button key={t} aria-pressed={tab === i} onClick={() => setTab(i)}>{t}</button>)}</div>
    <div className="scroll"><InstallBanner />{posts.map(p => <PostCard key={p.id} p={p} />)}
      {tab === 1 && !s.friends.length && <div className="empty"><h2>No friends here yet</h2><p>Wave at someone nearby. Once you’re talking, you can add them as a friend.</p><button className="btn" onClick={() => go('nearby')}>See who’s nearby</button></div>}</div></>
}

export function PostPage({ id }: { id: string }) {
  const s = useStore(), p = s.posts.find(x => x.id === id), [text, setText] = useState('')
  const submit = (e: FormEvent) => { e.preventDefault(); if (text.trim()) { addReply(id, text.trim()); setText('') } }
  return <><Header title="Post" backTo="home" />{!p || s.blocked.includes(p.by) ? <div className="empty"><h2>This post is gone</h2></div> : <><div className="scroll"><PostCard p={p} full />
    {p.replies.filter(r => !s.blocked.includes(r.by)).map(r => <article className="post" key={r.id}><Who id={r.by} /><div className="reply"><header><b>{nameOf(r.by)}</b> <span className="mu sm">{ago(r.at)}</span></header><p>{r.text}</p></div></article>)}</div>
    <form className="bar" onSubmit={submit}><input id="reply" aria-label="Write a reply" placeholder="Reply" value={text} maxLength={400} autoComplete="off" onChange={e => setText(e.target.value)} /><button className="ib" aria-label="Send reply" disabled={!text.trim()}><Icon n="send" /></button></form></>}</>
}

export function NewPost() {
  const [text, setText] = useState(''), [mediaId, setMediaId] = useState<string>(), [err, setErr] = useState(''), img = useMedia(mediaId)
  const pick = (f: File) => { setErr(''); shrinkPhoto(f).then(saveMedia).then(setMediaId, e => setErr(e.message)) }
  return <form className="fill" onSubmit={e => { e.preventDefault(); addPost(text.trim(), mediaId); swap('home') }}>
    <header className="hd"><h1>New post</h1><button className="btn small" disabled={!text.trim() && !mediaId}>Post</button></header>
    <div className="scroll pad compose"><Avatar id="me" /><div><textarea id="post" aria-label="Write a post" placeholder="What’s on your mind?" maxLength={500} rows={5} value={text} onChange={e => setText(e.target.value)} />
      {mediaId && <div className="attached"><img src={img} alt="Photo to post" /><button type="button" className="ib" aria-label="Remove photo" onClick={() => setMediaId(undefined)}><Icon n="close" /></button></div>}{err && <p className="err" role="alert">{err}</p>}</div></div>
    <div className="tools"><Pick accept="image/*" onFile={pick} label="Add a photo"><Icon n="photo" /></Pick><span className="mu sm">{500 - text.length} left</span></div></form>
}
