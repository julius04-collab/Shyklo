import { type FormEvent, useEffect, useRef, useState } from 'react'
import { personById, questionFor } from './data'
import { checkVideo, saveMedia, shrinkPhoto, useMedia } from './media'
import { SharedPost, Viewer } from './Feed'
import { type Message, ago, pauseChat, readChat, send, toggleFriend, useStore } from './store'
import { SafetyMenu } from './Safety'
import { Avatar, Header, Icon, Pick, go, swap } from './ui'

const clock = (s = 0) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const summary = (m?: Message) => !m ? 'Say hello' : (m.me ? 'You: ' : '') + (m.kind === 'voice' ? 'Voice note' : m.kind === 'photo' ? 'Photo' : m.kind === 'video' ? 'Video' : m.postId ? 'Shared a post' : m.text)

/** Wide screens: the list and the open chat side by side. */
export function ChatDesk({ id }: { id?: string }) {
  return <div className="desk"><section aria-label="Your chats"><Chats open={id} /></section><section>{id ? <ChatPage key={id} id={id} /> : <div className="empty"><h2>Pick a chat</h2><p>Your conversation opens here.</p></div>}</section></div>
}

export function Chats({ open }: { open?: string }) {
  const s = useStore(), rows = Object.entries(s.chats).map(([id, c]) => ({ id, c, last: c.messages.at(-1) })).sort((a, b) => (b.last?.at ?? Infinity) - (a.last?.at ?? Infinity))
  const waiting = Object.keys(s.waves).filter(id => s.waves[id] === 'back' && !s.chats[id]), incoming = Object.keys(s.waves).filter(id => s.waves[id] === 'in')
  return <><Header title="Chats" /><div className="scroll">
    {incoming.map(id => <button className="row" key={id} onClick={() => go('person-' + id)}><Avatar id={id} /><span><b>{personById(id)?.name}</b><span>Waved at you</span></span><i className="dot" /></button>)}
    {waiting.map(id => <button className="row" key={id} onClick={() => go('ask-' + id)}><Avatar id={id} /><span><b>{personById(id)?.name}</b><span>Waved back. Answer one question to start.</span></span><i className="dot" /></button>)}
    {rows.map(({ id, c, last }) => <button className="row" key={id} aria-current={open === id || undefined} onClick={() => open ? swap('chat-' + id) : go('chat-' + id)}><Avatar id={id} /><span><b>{personById(id)?.name}</b> {last && <small className="mu">{ago(last.at)}</small>}<span className={c.unread ? '' : 'mu'}>{summary(last)}</span></span>{c.unread && <i className="dot" />}</button>)}
    {!rows.length && !waiting.length && !incoming.length && <div className="empty"><h2>No chats yet</h2><p>When you wave and someone waves back, your chat shows up here.</p><button className="btn" onClick={() => go('nearby')}>See who’s nearby</button></div>}</div></>
}

const BARS = [8, 14, 22, 11, 18, 24, 13, 8, 16, 20, 10, 14, 7, 12, 18, 9, 15, 21, 10, 13]
function Voice({ m }: { m: Message }) {
  const url = useMedia(m.mediaId), ref = useRef<HTMLAudioElement>(null), [on, setOn] = useState(false), [t, setT] = useState(0), done = t / (m.secs || 1)
  return <div className="m me voice"><button className="ib" aria-label={on ? 'Pause voice note' : 'Play voice note'} disabled={!url} onClick={() => { const a = ref.current!; if (on) a.pause(); else a.play().catch(() => setOn(false)) }}><Icon n={on ? 'stop' : 'play'} /></button>
    <span className="wave" aria-hidden="true">{BARS.map((h, i) => <i key={i} style={{ height: h, opacity: on && i / BARS.length > done ? .4 : 1 }} />)}</span>{clock(on ? t : m.secs)}
    <audio ref={ref} src={url} onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => { setOn(false); setT(0) }} onTimeUpdate={e => setT(e.currentTarget.currentTime)} /></div>
}
function Picture({ m }: { m: Message }) {
  const url = useMedia(m.mediaId)
  const [big, setBig] = useState(false)
  return <div className="m me media">{m.kind === 'video' ? <video src={url} controls playsInline preload="metadata" /> : <button aria-label="Open photo" onClick={() => setBig(true)}><img src={url} alt="Photo you sent" /></button>}{big && url && <Viewer src={url} onClose={() => setBig(false)} />}</div>
}

const EMOJI = [...'😂😭🥲😅😌🙂😊🥰😍😎🤔🙃😴😮😬🤯🙄😤👋👍👎🙏👏💪🤝👀❤️🖤🔥✨🎉💯🎵⚽🍚☕🌙☀️🌧️🫠'.matchAll(/\p{Extended_Pictographic}\uFE0F?/gu)].map(x => x[0])
const MAX_VOICE = 120

function useRecorder(onDone: (b: Blob, secs: number) => void, onError: (m: string) => void) {
  const rec = useRef<MediaRecorder>(null), keep = useRef(false), done = useRef(onDone), [secs, setSecs] = useState<number>(), busy = useRef(false), alive = useRef(true)
  done.current = onDone
  useEffect(() => { alive.current = true; return () => { alive.current = false; if (rec.current?.state === 'recording') { keep.current = false; rec.current.stop() } } }, [])
  const stop = (save: boolean) => { keep.current = save; if (rec.current?.state === 'recording') rec.current.stop() }
  const start = async () => {
    if (busy.current) return
    busy.current = true
    try {
      if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error()
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) { stream.getTracks().forEach(t => t.stop()); return }
      const r = new MediaRecorder(stream), parts: Blob[] = [], t0 = Date.now(), len = () => (Date.now() - t0) / 1000
      const tick = setInterval(() => { setSecs(len()); if (len() >= MAX_VOICE) stop(true) }, 250)
      r.ondataavailable = e => { if (e.data.size) parts.push(e.data) }
      r.onstop = () => { clearInterval(tick); stream.getTracks().forEach(t => t.stop()); const n = len(); if (alive.current) setSecs(undefined); if (keep.current && parts.length && n > .6) done.current(new Blob(parts, { type: r.mimeType }), n) }
      rec.current = r; setSecs(0); r.start()
    } catch { onError('The microphone is blocked. Allow it in your browser settings to send voice notes.') }
    finally { busy.current = false }
  }
  return { secs, start, stop }
}

const hasNumber = (t: string) => /(?:\+?\d[\s().-]*){10,}/.test(t)

export function ChatPage({ id }: { id: string }) {
  const s = useStore(), p = personById(id), c = s.chats[id], [text, setText] = useState(''), [emoji, setEmoji] = useState(false), [menu, setMenu] = useState(false), [warn, setWarn] = useState(false), [err, setErr] = useState('')
  const end = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), count = c?.messages.length
  useEffect(() => { if (!c && !menu) swap('chats') }, [c, menu])
  useEffect(() => { readChat(id) }, [id, c?.unread])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [count])
  const rec = useRecorder((b, secs) => { saveMedia(b).then(mediaId => send(id, { kind: 'voice', mediaId, secs })) }, setErr)
  if (!p || !c) return null
  const deliver = () => { send(id, { text: text.trim() }); setText(''); setWarn(false); setEmoji(false); input.current?.focus() }
  const submit = (e: FormEvent) => { e.preventDefault(); if (!text.trim()) return; if (hasNumber(text) && c.messages.length < 20 && !warn) return setWarn(true); deliver() }
  const pick = async (f: File) => {
    setErr('')
    try {
      const video = f.type.startsWith('video/')
      if (video) await checkVideo(f)
      send(id, { kind: video ? 'video' : 'photo', mediaId: await saveMedia(video ? f : await shrinkPhoto(f)) })
    } catch (e) { setErr((e as Error).message) }
  }
  return <><Header title={<button className="who" onClick={() => go('person-' + id)}><Avatar id={id} /><span><b>{p.name}</b><small className="mu">{c.paused ? 'You’ll reply later' : p.mood}</small></span></button>} backTo="chats"><button className="ib" aria-label="Chat options" onClick={() => setMenu(true)}><Icon n="more" /></button></Header>
    <div className="scroll log"><div className="quiz"><b>{questionFor(id).q}</b><dl><div><dt>You</dt><dd>{c.answer}</dd></div><div><dt>{p.name}</dt><dd>{c.theirs}</dd></div></dl></div>
      {c.messages.map(m => m.note ? <p className="mu sm mid" key={m.id}>{m.text}</p> : m.kind === 'voice' ? <Voice m={m} key={m.id} /> : m.kind ? <Picture m={m} key={m.id} /> : m.postId ? <div className="m me shared" key={m.id}><SharedPost id={m.postId} /></div> : <div className={'m' + (m.me ? ' me' : '')} key={m.id}>{m.text}</div>)}<div ref={end} /></div>
    {err && <p className="err strip" role="alert">{err}<button className="ib" aria-label="Dismiss" onClick={() => setErr('')}><Icon n="close" /></button></p>}
    {warn && <div className="strip" role="alert"><p>That looks like a phone number. You two only just met, so share it only if you’re comfortable.</p><button className="btn small" onClick={deliver}>Send anyway</button><button className="btn small ghost" onClick={() => setWarn(false)}>Edit</button></div>}
    {emoji && <div className="emoji">{EMOJI.map(e => <button key={e} type="button" aria-label={e} onClick={() => setText(t => t + e)}>{e}</button>)}</div>}
    {rec.secs !== undefined ? <div className="bar rec"><button className="ib" aria-label="Delete recording" onClick={() => rec.stop(false)}><Icon n="bin" /></button><span><i className="dot" />Recording {clock(rec.secs)}</span><button className="ib go" aria-label="Send voice note" onClick={() => rec.stop(true)}><Icon n="send" /></button></div>
      : <form className="bar" onSubmit={submit}><Pick accept="image/*,video/*" onFile={pick} label="Send a photo or video"><Icon n="photo" /></Pick><button type="button" className="ib" aria-label="Emoji" aria-expanded={emoji} onClick={() => setEmoji(!emoji)}><Icon n="smile" /></button>
        <input ref={input} id="message" aria-label={`Message ${p.name}`} placeholder="Message" value={text} maxLength={2000} autoComplete="off" onChange={e => { setText(e.target.value); setWarn(false) }} />
        {text.trim() ? <button className="ib go" aria-label="Send"><Icon n="send" /></button> : <button key="mic" type="button" className="ib" aria-label="Record a voice note" onClick={() => { setErr(''); rec.start() }}><Icon n="mic" /></button>}</form>}
    {menu && <SafetyMenu id={id} onClose={() => setMenu(false)} onGone={() => swap('chats')}><button onClick={() => { toggleFriend(id); setMenu(false) }}>{s.friends.includes(id) ? 'Remove friend' : 'Add friend'}</button><button onClick={() => { pauseChat(id); setMenu(false) }}>Tell {p.name} you’ll reply later</button></SafetyMenu>}</>
}
