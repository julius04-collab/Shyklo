import { useState } from 'react'
import { INTERESTS, MOODS, WANTS } from './data'
import { PostCard } from './Feed'
import { saveMedia, shrinkPhoto, useMedia } from './media'
import { ageFrom, updateMe, useStore, visiblePosts } from './store'
import { Avatar, Chips, Choice, Header, LinkRow, Pick, back, go, nameOf } from './ui'

export function You() {
  const s = useStore(), { me } = s, age = ageFrom(me.born), posts = visiblePosts(s).filter(p => p.by === 'me')
  return <><Header title="You"><button className="btn small ghost" onClick={() => go('prefs')}>Settings</button></Header><div className="scroll"><div className="pad you">
    <div className="card-me"><Avatar id="me" big /><div><h2>{me.name}{!Number.isNaN(age) && `, ${age}`}</h2><p className="mu">{me.bio || 'No bio yet'}</p></div></div>
    {me.interests.length > 0 && <p>Into {me.interests.join(', ')}</p>}
    <button className="btn ghost" onClick={() => go('edit')}>Edit profile</button>
    <div><LinkRow to="friends" note={s.friends.length}>Friends</LinkRow><LinkRow to="saved" note={s.saved.length}>Saved posts</LinkRow></div>
    <h3>Right now</h3><Choice label="Right now" options={MOODS} value={me.mood} onPick={mood => updateMe({ mood })} />
    <h3>Here for</h3><Choice label="Here for" options={WANTS} value={me.want} onPick={want => updateMe({ want })} /><p className="mu sm">Dating is only shown to people who chose it too.</p></div>
    <section className="theirs"><h2>Your posts</h2>{posts.map(p => <PostCard key={p.id} p={p} />)}{!posts.length && <div className="empty"><p>You haven’t posted yet.</p><button className="btn" onClick={() => go('new')}>Write a post</button></div>}</section></div></>
}

export function Saved() {
  const s = useStore(), posts = s.saved.flatMap(id => visiblePosts(s).filter(p => p.id === id))
  return <><Header title="Saved posts" backTo="you" /><div className="scroll">{posts.map(p => <PostCard key={p.id} p={p} />)}{!posts.length && <div className="empty"><h2>Nothing saved</h2><p>Open a post’s menu and choose Save post. Only you can see this list.</p></div>}</div></>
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
