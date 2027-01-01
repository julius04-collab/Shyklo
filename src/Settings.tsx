import { useState } from 'react'
import { useInstall } from './install'
import { type Prefs, deleteAccount, logOut, newPassword, setDark, setPrefs, unblock, useStore } from './store'
import { Choice, Header, LinkRow, Sheet, Switch, swap, toast, useBusy } from './ui'

export function Settings() {
  const s = useStore(), inst = useInstall()
  return <><Header title="Settings" backTo="you" /><div className="scroll pad you"><div>
    <LinkRow to="account">Account</LinkRow><LinkRow to="privacy">Privacy and visibility</LinkRow><LinkRow to="alerts">Notifications</LinkRow><LinkRow to="blocked" note={s.blocked.length || ''}>Blocked people</LinkRow><LinkRow to="safety">Staying safe</LinkRow><LinkRow to="rules">Community rules</LinkRow></div>
    <Switch on={s.dark} onChange={() => setDark(!s.dark)} title="Dark mode" />
    {inst.can && <button className="btn" onClick={inst.start}>Install Shyklo</button>}<button className="btn ghost" onClick={() => logOut().then(() => swap('welcome'))}>Log out</button>
    <p className="mu sm mid">Shyklo 0.3</p></div>{inst.guide}</>
}

export function Account() {
  const { email } = useStore(), [erase, setErase] = useState(false), [pass, setPass] = useState(''), save = useBusy(), del = useBusy()
  return <><Header title="Account" backTo="prefs" /><form className="scroll pad form" noValidate onSubmit={e => { e.preventDefault(); if (pass.length < 6) return save.setErr('Use a password with at least 6 characters.'); save.run(async () => { await newPassword(pass); setPass(''); toast('Password changed') }) }}>
    <label>Email<input id="email" type="email" autoComplete="username" value={email} readOnly /></label><label>New password<input id="password" type="password" autoComplete="new-password" value={pass} onChange={e => setPass(e.target.value)} /></label>{save.err && <p className="err" role="alert">{save.err}</p>}<button className="btn" disabled={save.busy}>{save.busy ? 'Saving' : 'Change password'}</button>
    <h3>Leaving Shyklo</h3><p className="mu">This deletes your account, profile, chats, photos and posts.</p><button type="button" className="btn text" onClick={() => setErase(true)}>Delete my account</button></form>
    {erase && <Sheet title="Delete your account?" onClose={() => setErase(false)}><p>Your profile, chats, photos and posts will be gone for everyone. It can’t be undone.</p>{del.err && <p className="err" role="alert">{del.err}</p>}<button className="btn danger" disabled={del.busy} onClick={() => del.run(async () => { await deleteAccount(); swap('welcome') })}>{del.busy ? 'Deleting' : 'Delete my account'}</button><button className="btn ghost" onClick={() => setErase(false)}>Cancel</button></Sheet>}</>
}

const HOURS = ['1 hour', '2 hours', '4 hours']
const Toggle = ({ k, title, note }: { k: { [K in keyof Prefs]: Prefs[K] extends boolean ? K : never }[keyof Prefs]; title: string; note?: string }) => { const { prefs } = useStore(); return <Switch on={prefs[k]} onChange={() => setPrefs({ [k]: !prefs[k] })} title={title} note={note} /> }

export function Privacy() {
  const { prefs } = useStore()
  return <><Header title="Privacy and visibility" backTo="prefs" /><div className="scroll pad you"><h3>When I turn on visibility, hide me again after</h3><Choice label="Hide me after" options={HOURS} value={HOURS.find(h => parseInt(h) === prefs.hours) ?? ''} onPick={h => setPrefs({ hours: parseInt(h) })} />
    <h3>What others see</h3><div className="group"><Toggle k="showAge" title="My age" /><Toggle k="showDistance" title="Rough distance" note="Your exact location is never shown" /><Toggle k="receipts" title="When I’ve read a message" /></div></div></>
}
export const NotificationSettings = () => <><Header title="Notifications" backTo="prefs" /><div className="scroll pad you"><div className="group"><Toggle k="nMessages" title="Messages" /><Toggle k="nWaves" title="Waves" /><Toggle k="nReplies" title="Replies to my posts" /><Toggle k="quiet" title="Quiet hours" note="Nothing between 10 PM and 8 AM" /></div><p className="tip">Shyklo can’t send notifications while it’s closed yet. Your choices are saved for when it can.</p></div></>

export function Blocked() {
  const s = useStore()
  return <><Header title="Blocked people" backTo="prefs" /><div className="scroll">{s.blocked.map(({ id, name }) => <div className="row" key={id}><span className="av letter" aria-hidden="true">{name[0]?.toUpperCase()}</span><span><b>{name}</b></span><button className="btn small ghost" onClick={() => { unblock(id); toast(`${name} unblocked`) }}>Unblock</button></div>)}{!s.blocked.length && <div className="empty"><h2>You haven’t blocked anyone</h2><p>You can block someone from their profile or your chat.</p></div>}</div></>
}

const TIPS = [['Meet in a busy place', 'Choose a café, mall or campus for the first few times, during the day.'], ['Tell someone', 'Share who you’re meeting, where, and when you expect to be back.'], ['Get there your own way', 'Keep control of your transport so you can leave whenever you want.'], ['Never send money', 'Someone who asks for money, airtime or gift cards is a reason to report.'], ['Leave without explaining', 'You can stop replying, block or walk away at any time.']]
export const SafetyTips = () => <><Header title="Staying safe" backTo="prefs" /><div className="scroll pad read"><h2 className="big">Before you meet someone</h2>{TIPS.map(([t, d]) => <section key={t}><h3>{t}</h3><p>{d}</p></section>)}<section><h3>In danger right now?</h3><p>Call 112, Nigeria’s emergency number.</p><a className="btn danger call" href="tel:112">Call 112</a></section></div></>
const RULES = [['18 and older only', 'Report anyone who seems younger.'], ['Be yourself', 'No fake profiles, and no photos of someone else.'], ['Accept a no', 'If someone passes, stops replying or blocks you, leave it there.'], ['No harassment or hate', 'This includes threats, insults and sexual messages nobody asked for.'], ['No selling or scams', 'Don’t ask people for money or push products in chats.'], ['Keep private things private', 'Don’t post someone’s number, address, photos or messages without asking.']]
export const Rules = () => <><Header title="Community rules" backTo="prefs" /><div className="scroll pad read"><h2 className="big">Make it easy to be here</h2>{RULES.map(([t, d]) => <section key={t}><h3>{t}</h3><p>{d}</p></section>)}</div></>
