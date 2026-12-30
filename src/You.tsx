import { useState } from 'react'
import { INTERESTS, MOODS, WANTS } from './data'
import { useInstall } from './install'
import { saveMedia, shrinkPhoto, useMedia } from './media'
import { ageFrom, eraseAll, logOut, setDark, unblock, updateMe, useStore } from './store'
import { Avatar, Chips, Choice, Header, Pick, Sheet, Switch, back, go, nameOf, swap } from './ui'

export function You() {
  const s = useStore(), { me } = s, age = ageFrom(me.born), [erase, setErase] = useState(false), inst = useInstall()
  return <><Header title="You"><button className="btn small ghost" onClick={() => go('edit')}>Edit profile</button></Header><div className="scroll pad you">
    <div className="card-me"><Avatar id="me" big /><div><h2>{me.name}{!Number.isNaN(age) && `, ${age}`}</h2><p className="mu">{me.bio || 'No bio yet'}</p></div></div>
    {me.interests.length > 0 && <p>Into {me.interests.join(', ')}</p>}
    <button className="opt plain" onClick={() => go('friends')}><span>Friends</span><span className="mu">{s.friends.length}</span></button>
    <h3>Right now</h3><Choice label="Right now" options={MOODS} value={me.mood} onPick={mood => updateMe({ mood })} />
    <h3>Here for</h3><Choice label="Here for" options={WANTS} value={me.want} onPick={want => updateMe({ want })} /><p className="mu sm">Dating is only shown to people who chose it too.</p>
    <h3>App</h3><Switch on={s.dark} onChange={() => setDark(!s.dark)} title="Dark mode" />
    {s.blocked.length > 0 && <><h3>Blocked</h3>{s.blocked.map(id => <div className="opt plain" key={id}><span>{nameOf(id)}</span><button className="btn small ghost" onClick={() => unblock(id)}>Unblock</button></div>)}</>}
    {inst.can && <button className="btn" onClick={inst.start}>Install Shyklo</button>}<button className="btn ghost" onClick={() => { logOut(); swap('welcome') }}>Log out</button><button className="btn text bad" onClick={() => setErase(true)}>Delete my data</button>
    <p className="mu sm mid">Preview. Everything you add stays on this device.</p></div>{inst.guide}
    {erase && <Sheet title="Delete everything?" onClose={() => setErase(false)}><p>This removes your profile, chats, photos and posts from this device. It can’t be undone.</p><button className="btn danger" onClick={() => eraseAll().then(() => swap('welcome'))}>Delete my data</button><button className="btn ghost" onClick={() => setErase(false)}>Cancel</button></Sheet>}</>
}

export function Friends() {
  const s = useStore()
  return <><Header title="Friends" backTo="you" /><div className="scroll">{s.friends.map(id => <button className="row" key={id} onClick={() => go('person-' + id)}><Avatar id={id} /><span><b>{nameOf(id)}</b></span></button>)}{!s.friends.length && <div className="empty"><h2>No friends yet</h2><p>Once you’re talking to someone, you can add them from their profile.</p></div>}</div></>
}

export function Edit() {
  const { me } = useStore(), [d, setD] = useState(me), [err, setErr] = useState(''), photo = useMedia(d.photoId)
  const pick = (f: File) => { setErr(''); shrinkPhoto(f).then(saveMedia).then(photoId => setD(x => ({ ...x, photoId })), e => setErr(e.message)) }
  const save = () => { if (!d.name.trim()) return setErr('Your name can’t be empty.'); updateMe({ name: d.name.trim(), bio: d.bio.trim(), interests: d.interests, photoId: d.photoId }); back('you') }
  return <><Header title="Edit profile" backTo="you"><button className="btn small" onClick={save}>Save</button></Header><div className="scroll pad form">
    <Pick accept="image/*" onFile={pick} label={photo ? 'Change photo' : 'Add a photo'} className="photo">{photo ? <img src={photo} alt="Your photo, blurred the way others first see it" /> : <span>Add a photo</span>}</Pick><p className="mu sm mid">This is how people first see your photo.</p>
    {err && <p className="err" role="alert">{err}</p>}<label>First name or nickname<input id="name" value={d.name} maxLength={24} onChange={e => setD({ ...d, name: e.target.value })} /></label>
    <label>About you<textarea id="bio" rows={3} maxLength={160} value={d.bio} onChange={e => setD({ ...d, bio: e.target.value })} /></label><h3>Into, up to five</h3><Chips value={d.interests} onChange={interests => setD({ ...d, interests })} options={INTERESTS} /></div></>
}
