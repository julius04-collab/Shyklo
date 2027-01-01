import { type FormEvent, Fragment, useEffect, useRef, useState } from 'react'
import { questionFor } from './data'
import { checkVideo, shrinkPhoto, stream, useMedia } from './media'
import { FRIEND } from './Nearby'
import { SharedPost, Viewer } from './Feed'
import { type Message, ago, loadChat, personById, readChat, resend, send, toggleFriend, useStore } from './store'
import { SafetyMenu } from './Safety'
import { Avatar, Header, Icon, Pick, go, nameOf, swap, toast } from './ui'

const clock = (s = 0) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const summary = (m?: Message) => !m ? 'Say hello' : (m.me ? 'You: ' : '') + (m.kind === 'voice' ? 'Voice note' : m.kind === 'photo' ? 'Photo' : m.kind === 'video' ? 'Video' : m.kind === 'post' ? 'Shared a post' : m.kind === 'later' ? 'Will reply later' : m.text)

/** Wide screens: the list and the open chat side by side. */
export function ChatDesk({ id }: { id?: string }) {
  return <div className="desk"><section aria-label="Your chats"><Chats open={id} /></section><section>{id ? <ChatPage key={id} id={id} /> : <div className="empty"><h2>Pick a chat</h2><p>Your conversation opens here.</p></div>}</section></div>
}

export function Chats({ open }: { open?: string }) {
  const s = useStore(), rows = Object.entries(s.chats).map(([id, c]) => ({ id, c, last: c.last })).sort((a, b) => (b.last?.at ?? b.c.at) - (a.last?.at ?? a.c.at))
  const waiting = Object.keys(s.waves).filter(id => s.waves[id] === 'back' && !s.chats[id]), incoming = Object.keys(s.waves).filter(id => s.waves[id] === 'in')
  return <><Header title="Chats" /><div className="scroll">
    {incoming.map(id => <button className="row" key={id} onClick={() => go('person-' + id)}><Avatar id={id} /><span><b>{nameOf(id)}</b><span>Waved at you</span></span><i className="dot" /></button>)}
    {waiting.map(id => <button className="row" key={id} onClick={() => go('ask-' + id)}><Avatar id={id} /><span><b>{nameOf(id)}</b><span>You both waved. Answer one question to start.</span></span><i className="dot" /></button>)}
    {rows.map(({ id, c, last }) => <button className="row" key={id} aria-current={open === id || undefined} onClick={() => open ? swap('chat-' + id) : go('chat-' + id)}><Avatar id={id} /><span><b>{nameOf(id)}</b> {last && <small className="mu">{ago(last.at)}</small>}<span className={c.unread ? '' : 'mu'}>{summary(last)}</span></span>{c.unread && <i className="dot" />}</button>)}
    {!rows.length && !waiting.length && !incoming.length && <div className="empty"><h2>No chats yet</h2><p>When you wave and someone waves back, your chat shows up here.</p><button className="btn" onClick={() => go('nearby')}>See who’s nearby</button></div>}</div></>
}

const bubble = (m: Message) => 'm' + (m.me ? ' me' : '') + (m.state === 'sending' ? ' sending' : '')
const BARS = [8, 14, 22, 11, 18, 24, 13, 8, 16, 20, 10, 14, 7, 12, 18, 9, 15, 21, 10, 13]
function Voice({ m }: { m: Message }) {
  const url = useMedia(m.path), ref = useRef<HTMLAudioElement>(null), [on, setOn] = useState(false), [t, setT] = useState(0), done = t / (m.secs || 1)
  return <div className={bubble(m) + ' voice'}><button className="ib" aria-label={on ? 'Pause voice note' : 'Play voice note'} disabled={!url} onClick={() => { const a = ref.current!; if (on) a.pause(); else a.play().catch(() => setOn(false)) }}><Icon n={on ? 'stop' : 'play'} /></button>
    <span className="wave" aria-hidden="true">{BARS.map((h, i) => <i key={i} style={{ height: h, opacity: on && i / BARS.length > done ? .4 : 1 }} />)}</span>{clock(on ? t : m.secs)}
    <audio ref={ref} src={url} onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => { setOn(false); setT(0) }} onTimeUpdate={e => setT(e.currentTarget.currentTime)} /></div>
}
function Picture({ m }: { m: Message }) {
  const url = useMedia(m.path), [big, setBig] = useState(false)
  return <div className={bubble(m) + ' media'}><button aria-label="Open photo" disabled={!url} onClick={() => setBig(true)}>{url ? <img src={url} alt={m.me ? 'Photo you sent' : 'Photo you were sent'} /> : <span className="wait">Photo</span>}</button>{big && url && <Viewer src={url} onClose={() => setBig(false)} />}</div>
}
/** Someone else's video loads only when tapped, to save mobile data. */
function Clip({ m }: { m: Message }) {
  const own = useMedia(m.path, false), [far, setFar] = useState(''), url = own ?? far
  return <div className={bubble(m) + ' media'}>{url ? <video src={url} controls autoPlay={!!far} playsInline preload="metadata" onError={() => toast('This phone can’t play that video')} /> : <button className="wait" onClick={() => stream(m.path!).then(setFar, e => toast(e.message))}><Icon n="play" />Play video</button>}</div>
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
      const type = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t)), r = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32_000 }), parts: Blob[] = [], t0 = Date.now(), len = () => (Date.now() - t0) / 1000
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
  useEffect(() => { if (c) loadChat(id).catch(() => { /* shows the saved messages */ }) }, [id, !c, c?.last?.id, c?.seen])
  useEffect(() => { readChat(id) }, [id, c?.unread])
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [count])
  const rec = useRecorder((b, secs) => { send(id, { kind: 'voice', secs }, b) }, setErr)
  if (!p || !c) return null
  const final = c.messages.at(-1), seen = final?.me && !final.state && !!c.seen && c.seen >= final.at
  const deliver = () => { send(id, { kind: 'text', text: text.trim() }); setText(''); setWarn(false); setEmoji(false); input.current?.focus() }
  const submit = (e: FormEvent) => { e.preventDefault(); if (!text.trim()) return; if (hasNumber(text) && c.messages.length < 20 && !warn) return setWarn(true); deliver() }
  const pick = async (f: File) => {
    setErr('')
    try {
      const video = f.type.startsWith('video/')
      if (video) await checkVideo(f)
      await send(id, { kind: video ? 'video' : 'photo' }, video ? f : await shrinkPhoto(f))
    } catch (e) { setErr((e as Error).message) }
  }
  return <><Header title={<button className="who" onClick={() => go('person-' + id)}><Avatar id={id} /><span><b>{p.name}</b><small className="mu">{p.mood}</small></span></button>} backTo="chats"><button className="ib" aria-label="Chat options" onClick={() => setMenu(true)}><Icon n="more" /></button></Header>
    <div className="scroll log"><div className="quiz"><b>{questionFor(s.pairs[id]).q}</b><dl><div><dt>You</dt><dd>{c.answer}</dd></div><div><dt>{p.name}</dt><dd className={c.theirs ? '' : 'mu'}>{c.theirs ?? 'Not answered yet'}</dd></div></dl></div>
      {c.messages.map(m => <Fragment key={m.id}>{m.kind === 'later' ? <p className="mu sm mid">{m.me ? `${p.name} can see that you’ll reply later` : `${p.name} will reply later`}</p> : m.kind === 'voice' ? <Voice m={m} /> : m.kind === 'photo' ? <Picture m={m} /> : m.kind === 'video' ? <Clip m={m} /> : m.kind === 'post' ? <div className={bubble(m) + ' shared'}><SharedPost id={m.postId} /></div> : <div className={bubble(m)}>{m.text}</div>}
        {m.state === 'failed' && <button className="again" onClick={() => resend(id, m)}>Not sent. Tap to try again</button>}</Fragment>)}{seen && <small className="mu seen">Seen</small>}<div ref={end} /></div>
    {err && <p className="err strip" role="alert">{err}<button className="ib" aria-label="Dismiss" onClick={() => setErr('')}><Icon n="close" /></button></p>}
    {warn && <div className="strip" role="alert"><p>That looks like a phone number. You two only just met, so share it only if you’re comfortable.</p><button className="btn small" onClick={deliver}>Send anyway</button><button className="btn small ghost" onClick={() => setWarn(false)}>Edit</button></div>}
    {emoji && <div className="emoji">{EMOJI.map(e => <button key={e} type="button" aria-label={e} onClick={() => setText(t => t + e)}>{e}</button>)}</div>}
    {rec.secs !== undefined ? <div className="bar rec"><button className="ib" aria-label="Delete recording" onClick={() => rec.stop(false)}><Icon n="bin" /></button><span><i className="dot" />Recording {clock(rec.secs)}</span><button className="ib go" aria-label="Send voice note" onClick={() => rec.stop(true)}><Icon n="send" /></button></div>
      : <form className="bar" onSubmit={submit}><Pick accept="image/*,video/*" onFile={pick} label="Send a photo or video"><Icon n="photo" /></Pick><button type="button" className="ib" aria-label="Emoji" aria-expanded={emoji} onClick={() => setEmoji(!emoji)}><Icon n="smile" /></button>
        <input ref={input} id="message" aria-label={`Message ${p.name}`} placeholder="Message" value={text} maxLength={2000} autoComplete="off" onChange={e => { setText(e.target.value); setWarn(false) }} />
        {text.trim() ? <button className="ib go" aria-label="Send"><Icon n="send" /></button> : <button key="mic" type="button" className="ib" aria-label="Record a voice note" onClick={() => { setErr(''); rec.start() }}><Icon n="mic" /></button>}</form>}
    {menu && <SafetyMenu id={id} onClose={() => setMenu(false)} onGone={() => swap('chats')}><button onClick={() => { toggleFriend(id); setMenu(false) }}>{FRIEND[c.friend]}</button><button onClick={() => { send(id, { kind: 'later' }); setMenu(false) }}>Tell {p.name} you’ll reply later</button></SafetyMenu>}</>
}
