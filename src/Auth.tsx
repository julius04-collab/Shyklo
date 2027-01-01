import { type FormEvent, useState } from 'react'
import { type Want, INTERESTS, WANTS } from './data'
import { keep, shrinkPhoto, useMedia } from './media'
import { type Problem, linkError } from './server'
import { ageFrom, becomeVisible, createAccount, createProfile, logIn, logOut, resendLink, retry, sendReset } from './store'
import { Chips, Choice, Header, Logo, Mark, Pick, go, swap, useBusy } from './ui'

export function Welcome() {
  return <main className="welcome"><div className="faces" aria-hidden="true">{[1, 2, 3, 4, 5, 6].map(i => <img key={i} src={`./people/p${i}.jpg`} alt="" />)}</div><div className="intro"><Logo />
    <h1>Know the people around you.</h1><p>Find someone nearby, wave, and talk only if you both want to.</p>
    <button className="btn red" onClick={() => go('join')}>Create account</button><button className="btn ghost" onClick={() => go('login')}>Log in</button>
    <small>For people 18 and older.</small></div></main>
}

/** Picture beside the forms on wide screens. */
export const AuthArt = () => <aside className="art"><img src="./people/p4.jpg" alt="" /><Logo /><p>Find someone nearby, wave, and talk only if you both want to.</p></aside>

// Someone who opened a shared post link sees that post after logging in.
let wanted = ''
export const remember = (route: string) => { if (route.startsWith('post-')) wanted = route }
const enter = (to = 'home') => { swap(wanted || to); wanted = '' }
const EMAIL = <T extends { email: string }>(d: T, set: (d: T) => void) => <label>Email<input id="email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" value={d.email} onChange={e => set({ ...d, email: e.target.value.trim() })} /></label>
const looksRight = (email: string) => /^\S+@\S+\.\S+$/.test(email)

export function Login() {
  const [d, setD] = useState({ email: '', pass: '' }), { busy, err, setErr, run } = useBusy(), [unopened, setUnopened] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault(); setUnopened(false)
    if (!looksRight(d.email) || !d.pass) return setErr('Enter your email and password.')
    run(async () => { try { await logIn(d.email, d.pass); enter() } catch (x) { setUnopened((x as Problem).code === 'email_not_confirmed'); throw x } })
  }
  return <main className="page"><Header title="" backTo="welcome" /><form className="scroll pad form" onSubmit={submit} noValidate>
    <h1 className="big">Welcome back</h1>{linkError && <p className="tip">{linkError}</p>}{EMAIL(d, setD)}
    <label>Password<input id="password" type="password" autoComplete="current-password" value={d.pass} onChange={e => setD({ ...d, pass: e.target.value })} /></label>
    {err && <p className="err" role="alert">{err}</p>}
    <button className="btn" disabled={busy}>{busy ? 'Logging in' : 'Log in'}</button>{unopened && <button type="button" className="btn ghost" onClick={() => run(async () => { await resendLink(d.email); setUnopened(false); setErr('We sent a new link. Check your email.') })}>Send the link again</button>}<button type="button" className="btn text" onClick={() => go('forgot')}>Forgot password?</button>
  </form></main>
}

export function Forgot() {
  const [d, setD] = useState({ email: '' }), [done, setDone] = useState(false), { busy, err, setErr, run } = useBusy()
  const submit = (e: FormEvent) => { e.preventDefault(); if (!looksRight(d.email)) return setErr('Enter your email.'); run(async () => { await sendReset(d.email); setDone(true) }) }
  return <main className="page"><Header title="" backTo="login" /><form className="scroll pad form" noValidate onSubmit={submit}>
    {done ? <><h1 className="big">Check your email</h1><p className="mu">If {d.email} has an account, a link to set a new password is on its way. Look in spam too.</p><button type="button" className="btn" onClick={() => swap('login')}>Back to log in</button></>
      : <><h1 className="big">Reset your password</h1><p className="mu">Enter your email and we’ll send you a link.</p>{EMAIL(d, setD)}{err && <p className="err" role="alert">{err}</p>}<button className="btn" disabled={busy}>{busy ? 'Sending' : 'Send link'}</button></>}</form></main>
}

export function Allow() {
  const { busy, err, run } = useBusy()
  return <div className="scroll pad form allow"><div className="rings" aria-hidden="true"><i /><i /><i /><b /></div><h1 className="big">Find people near you</h1><p className="mu">Shyklo needs your location to show who’s around. Others only ever see a rough distance, and only while you choose to be visible.</p>{err && <p className="err" role="alert">{err}</p>}<button className="btn" disabled={busy} onClick={() => run(async () => { await becomeVisible(); swap('nearby') })}>{busy ? 'Finding your area' : 'Allow location and be visible'}</button><button className="btn ghost" onClick={() => swap('home')}>Not now</button></div>
}

/** Full-screen states: starting up, no connection, removed accounts. */
export function Gate({ state }: { state: 'loading' | 'offline' | 'setup' | 'banned' }) {
  const out = <button className="btn ghost" onClick={() => logOut().then(() => swap('welcome'))}>Log out</button>
  return <main className="page gatebox">{state === 'loading' ? <Mark /> : <div className="empty" role="alert">{state === 'offline' ? <><h1>No connection</h1><p>Check your internet, then try again.</p><button className="btn" onClick={retry}>Try again</button></> : state === 'setup' ? <><h1>Shyklo is almost ready</h1><p>The last part of the setup isn’t finished yet. Try again in a few minutes.</p><button className="btn" onClick={retry}>Try again</button>{out}</>
    : <><h1>This account was removed</h1><p>It broke the community rules, so it can’t be used any more.</p>{out}</>}</div>}</main>
}

export function Join() {
  const [d, setD] = useState({ email: '', pass: '' }), [sent, setSent] = useState(false), { busy, err, setErr, run } = useBusy()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!looksRight(d.email)) return setErr('Enter your email.')
    if (d.pass.length < 6) return setErr('Use a password with at least 6 characters.')
    run(async () => { if (await createAccount(d.email, d.pass)) setSent(true) })
  }
  if (sent) return <main className="page"><Header title="" backTo="welcome" /><div className="scroll pad form"><h1 className="big">Check your email</h1><p className="mu">We sent a link to {d.email}. Open it to finish your account. Look in spam too.</p>{err && <p role="status">{err}</p>}
    <button className="btn" onClick={() => swap('login')}>I’ve opened it. Log in</button><button className="btn ghost" disabled={busy} onClick={() => run(async () => { await resendLink(d.email); setErr('Sent again.') })}>Send it again</button></div></main>
  return <main className="page"><Header title={<Steps at={0} />} backTo="welcome" /><form className="scroll pad form" onSubmit={submit} noValidate><h1 className="big">Create your account</h1>{EMAIL(d, setD)}
    <label>Password<input id="password" type="password" autoComplete="new-password" value={d.pass} onChange={e => setD({ ...d, pass: e.target.value })} /></label>{err && <p className="err" role="alert">{err}</p>}<button className="btn" disabled={busy}>{busy ? 'Creating your account' : 'Continue'}</button></form></main>
}
const Steps = ({ at }: { at: number }) => <span className="steps" role="img" aria-label={`Step ${at + 1} of 5`}>{[0, 1, 2, 3, 4].map(i => <i key={i} className={i <= at ? 'on' : ''} />)}</span>

/** The rest of sign-up, for anyone who has an account but no profile yet. */
export function Profile() {
  const [step, setStep] = useState(1), [name, setName] = useState(''), [born, setBorn] = useState(''), [want, setWant] = useState<Want>('Friends')
  const [interests, setInterests] = useState<string[]>([]), [bio, setBio] = useState(''), [draft, setDraft] = useState<string>(), { busy, err, setErr, run } = useBusy()
  const photo = useMedia(draft)
  const next = (e: FormEvent) => {
    e.preventDefault(); setErr('')
    if (step === 1) {
      if (!name.trim()) return setErr('Add the name you want people to see.')
      const age = ageFrom(born)
      if (Number.isNaN(age) || age > 110) return setErr('Add your date of birth.')
      if (age < 18) return setErr('Shyklo is only for people 18 and older.')
    }
    if (step < 4) return setStep(step + 1)
    run(async () => { await createProfile({ name: name.trim(), born, want, interests, bio: bio.trim() }, draft); enter('allow') })
  }
  const pick = (f: File) => run(async () => setDraft(await keep(await shrinkPhoto(f))))
  return <main className="page">
    <header className="hd"><Steps at={step} /><button className="btn small ghost" onClick={() => logOut().then(() => swap('welcome'))}>Log out</button></header>
    <form className="scroll pad form" onSubmit={next} noValidate>
      {step === 1 && <><h1 className="big">Who are you?</h1>
        <label>First name or nickname<input id="name" value={name} maxLength={24} autoComplete="given-name" onChange={e => setName(e.target.value)} /></label>
        <label>Date of birth<input id="born" type="date" value={born} onChange={e => setBorn(e.target.value)} /></label><p className="mu">People see your age, never your birthday. You can’t change it later.</p></>}
      {step === 2 && <><h1 className="big">What are you here for?</h1><p className="mu">You can change this any time. Dating is only shown to people who chose it too.</p><Choice label="Here for" options={WANTS} value={want} onPick={setWant} /></>}
      {step === 3 && <><h1 className="big">What are you into?</h1><p className="mu">Pick up to five.</p><Chips value={interests} onChange={setInterests} options={INTERESTS} /></>}
      {step === 4 && <><h1 className="big">Show a little of yourself</h1><p className="mu">Both are optional. Your photo stays blurred until you and someone else have each sent five messages.</p>
        <Pick accept="image/*" onFile={pick} label={photo ? 'Change photo' : 'Add a photo'} className="photo">{photo ? <img src={photo} alt="Your photo, blurred the way others first see it" /> : <span>Add a photo</span>}</Pick>
        <label>About you<textarea id="bio" value={bio} maxLength={160} rows={3} onChange={e => setBio(e.target.value)} /></label></>}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? 'One moment' : step < 4 ? 'Continue' : 'Enter Shyklo'}</button>{step > 1 && <button type="button" className="btn ghost" onClick={() => { setErr(''); setStep(step - 1) }}>Previous step</button>}
    </form></main>
}
