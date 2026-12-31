import { type FormEvent, useState } from 'react'
import { type Want, INTERESTS, WANTS } from './data'
import { saveMedia, shrinkPhoto, useMedia } from './media'
import { ageFrom, logIn, signUp } from './store'
import { Chips, Choice, Header, Logo, Pick, go, swap } from './ui'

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
const Preview = () => <p className="tip">Accounts aren’t connected yet. Nothing you type here is checked or sent, and you can leave it blank.</p>

export function Login() {
  const submit = (e: FormEvent) => { e.preventDefault(); logIn(); enter() }
  return <main className="page"><Header title="" backTo="welcome" /><form className="scroll pad form" onSubmit={submit} noValidate>
    <h1 className="big">Welcome back</h1>
    <label>Email<input id="email" type="email" autoComplete="email" /></label>
    <label>Password<input id="password" type="password" autoComplete="current-password" /></label>
    <button className="btn">Log in</button><button type="button" className="btn text" onClick={() => go('forgot')}>Forgot password?</button><Preview />
  </form></main>
}

export function Forgot() {
  const [done, setDone] = useState(false)
  return <main className="page"><Header title="" backTo="login" /><form className="scroll pad form" noValidate onSubmit={e => { e.preventDefault(); setDone(true) }}>
    {done ? <><h1 className="big">Check your email</h1><p className="mu">If that address has an account, a link to set a new password will be waiting there.</p><button type="button" className="btn" onClick={() => swap('login')}>Back to log in</button><p className="tip">Preview only. No email was sent.</p></>
      : <><h1 className="big">Reset your password</h1><p className="mu">Enter your email and we’ll send you a link.</p><label>Email<input id="email" type="email" autoComplete="email" /></label><button className="btn">Send link</button></>}</form></main>
}

export function Allow() {
  const [busy, setBusy] = useState(false)
  const ask = () => { if (!navigator.geolocation) return swap('nearby'); setBusy(true); navigator.geolocation.getCurrentPosition(() => swap('nearby'), () => swap('nearby'), { timeout: 10_000 }) }
  return <div className="scroll pad form allow"><div className="rings" aria-hidden="true"><i /><i /><i /><b /></div><h1 className="big">Find people near you</h1><p className="mu">Shyklo needs your location to show who’s around. Others only ever see a rough distance, and only while you choose to be visible.</p><button className="btn" disabled={busy} onClick={ask}>{busy ? 'Waiting for permission' : 'Allow location'}</button><button className="btn ghost" onClick={() => swap('home')}>Not now</button></div>
}

export function Join() {
  const [step, setStep] = useState(0), [name, setName] = useState(''), [born, setBorn] = useState(''), [want, setWant] = useState<Want>('Friends')
  const [interests, setInterests] = useState<string[]>([]), [bio, setBio] = useState(''), [photoId, setPhotoId] = useState<string>(), [err, setErr] = useState('')
  const photo = useMedia(photoId)
  const next = (e: FormEvent) => {
    e.preventDefault(); setErr('')
    if (step === 1) {
      if (!name.trim()) return setErr('Add the name you want people to see.')
      const age = ageFrom(born)
      if (Number.isNaN(age) || age > 110) return setErr('Add your date of birth.')
      if (age < 18) return setErr('Shyklo is only for people 18 and older.')
    }
    if (step < 4) return setStep(step + 1)
    signUp({ name: name.trim(), born, want, interests, bio: bio.trim(), photoId }); enter('allow')
  }
  const pick = (f: File) => { setErr(''); shrinkPhoto(f).then(saveMedia).then(setPhotoId, e => setErr(e.message)) }
  return <main className="page">
    <Header title={<span className="steps" role="img" aria-label={`Step ${step + 1} of 5`}>{[0, 1, 2, 3, 4].map(i => <i key={i} className={i <= step ? 'on' : ''} />)}</span>} backTo="welcome" />
    <form className="scroll pad form" onSubmit={next} noValidate>
      {step === 0 && <><h1 className="big">Create your account</h1>
        <label>Email<input id="email" type="email" autoComplete="email" /></label><label>Password<input id="password" type="password" autoComplete="new-password" /></label><Preview /></>}
      {step === 1 && <><h1 className="big">Who are you?</h1>
        <label>First name or nickname<input id="name" value={name} maxLength={24} autoComplete="given-name" onChange={e => setName(e.target.value)} /></label>
        <label>Date of birth<input id="born" type="date" value={born} onChange={e => setBorn(e.target.value)} /></label><p className="mu">People see your age, never your birthday.</p></>}
      {step === 2 && <><h1 className="big">What are you here for?</h1><p className="mu">You can change this any time. Dating is only shown to people who chose it too.</p><Choice label="Here for" options={WANTS} value={want} onPick={setWant} /></>}
      {step === 3 && <><h1 className="big">What are you into?</h1><p className="mu">Pick up to five.</p><Chips value={interests} onChange={setInterests} options={INTERESTS} /></>}
      {step === 4 && <><h1 className="big">Show a little of yourself</h1><p className="mu">Both are optional. Your photo starts blurred and clears as you and someone else talk.</p>
        <Pick accept="image/*" onFile={pick} label={photo ? 'Change photo' : 'Add a photo'} className="photo">{photo ? <img src={photo} alt="Your photo, blurred the way others first see it" /> : <span>Add a photo</span>}</Pick>
        <label>About you<textarea id="bio" value={bio} maxLength={160} rows={3} onChange={e => setBio(e.target.value)} /></label></>}
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn">{step < 4 ? 'Continue' : 'Enter Shyklo'}</button>{step > 0 && <button type="button" className="btn ghost" onClick={() => { setErr(''); setStep(step - 1) }}>Previous step</button>}
    </form></main>
}
