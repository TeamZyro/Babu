import { useEffect, useMemo, useRef, useState } from 'react'
import { Heart, ImagePlus, Link2, Copy, Check, Trash2, Plus, Sparkles, ArrowLeft } from 'lucide-react'
import cfg from './config'
import { apiUrl, shareLink } from './routing'
import { Floaters } from './components'
import { Fliers, Starfield } from './decor'
import { MUSIC_PRESETS, startMusic, startUploadMusic, stopMusic } from './automusic'
import { AccountBar, saveDraft, logActivity } from './account'

export const MAX_PHOTOS = 10
const MAX_LETTERS = 10
export const MAX_MUSIC_BYTES = 6 * 1024 * 1024 // 6 MB

// Resize/compress an uploaded photo in the browser so the design stays
// small enough for MongoDB: max ~900px on the long side, JPEG.
export function compressPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const scale = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight))
        const w = Math.max(1, Math.round(img.naturalWidth * scale))
        const h = Math.max(1, Math.round(img.naturalHeight * scale))
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)
        URL.revokeObjectURL(url)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      } catch (e) {
        URL.revokeObjectURL(url)
        reject(e)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('bad image'))
    }
    img.src = url
  })
}

export function Creator({ basePath, account, navigate, initialDraft }) {
  const [name, setName] = useState('')
  const [creatorName, setCreatorName] = useState('')
  const [password, setPassword] = useState('')
  const [hint, setHint] = useState('')
  const [signOff, setSignOff] = useState(cfg.signOff || 'Only Yours.')
  const [photos, setPhotos] = useState([])
  const [letters, setLetters] = useState(() =>
    cfg.letters.map((l) => ({ title: l.title, body: l.body })))
  const [reasonsText, setReasonsText] = useState(() => cfg.reasons.join('\n'))
  const [meetingDate, setMeetingDate] = useState('')
  const [finalMessage, setFinalMessage] = useState(cfg.finalMessage)
  const [music, setMusic] = useState('piano')
  const [musicFile, setMusicFile] = useState('') // data URL
  const [musicName, setMusicName] = useState('')
  const [musicSize, setMusicSize] = useState(0)
  const [previewing, setPreviewing] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [result, setResult] = useState(null) // { link, storage }
  const [copied, setCopied] = useState(false)
  const [editingDraftId, setEditingDraftId] = useState(initialDraft?.id || null)
  const [draftMsg, setDraftMsg] = useState('')
  const [draftBusy, setDraftBusy] = useState(false)
  const fileRef = useRef(null)
  const musicRef = useRef(null)
  const resultRef = useRef(null)

  useEffect(() => () => stopMusic(), [])

  const togglePreview = () => {
    if (previewing) { stopMusic(); setPreviewing(false) }
    else if (musicFile) { startUploadMusic(musicFile, music); setPreviewing(true) }
    else if (music !== 'none') { startMusic(music); setPreviewing(true) }
  }
  const pickMusic = (id) => {
    setMusic(id)
    if (previewing && !musicFile) {
      if (id === 'none') { stopMusic(); setPreviewing(false) }
      else startMusic(id)
    }
  }

  const addMusicFile = (file) => {
    setError('')
    if (musicRef.current) musicRef.current.value = ''
    if (!file) return
    const ext = (file.name.split('.').pop() || '').toLowerCase()
    const mimeByExt = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm', flac: 'audio/flac' }
    const typeOk = file.type.startsWith('audio/') ||
      ((file.type === '' || file.type === 'application/octet-stream') && mimeByExt[ext])
    if (!typeOk) {
      setError('Please choose a music file — MP3, M4A, AAC, OGG or WAV will work.')
      return
    }
    if (file.size > MAX_MUSIC_BYTES) {
      setError(`This music file is too big (${(file.size / 1024 / 1024).toFixed(1)} MB) — please use a file up to 6 MB. MP3 is best.`)
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      stopMusic(); setPreviewing(false)
      let dataUrl = String(reader.result || '')
      // Android kabhi type khaali/octet-stream deta hai — extension se sahi mime lagao
      if (mimeByExt[ext] && !dataUrl.startsWith('data:audio/')) {
        dataUrl = dataUrl.replace(/^data:[^;,]*/, 'data:' + mimeByExt[ext])
      }
      setMusicFile(dataUrl)
      setMusicName(file.name.slice(0, 120))
      setMusicSize(file.size)
    }
    reader.onerror = () => setError('Could not read that music file. Please try another file.')
    reader.readAsDataURL(file)
  }

  const removeMusicFile = () => {
    stopMusic(); setPreviewing(false)
    setMusicFile(''); setMusicName(''); setMusicSize(0)
  }

  const reasons = useMemo(
    () => reasonsText.split('\n').map((r) => r.trim()).filter(Boolean),
    [reasonsText])

  const addPhotos = async (files) => {
    setError('')
    const list = [...files].filter((f) => f.type.startsWith('image/'))
    if (!list.length) {
      setError('Please choose a photo file (JPG/PNG). HEIC photos from some phones do not open here — take a screenshot and upload that instead.')
      return
    }
    const room = MAX_PHOTOS - photos.length
    if (room <= 0) {
      setError(`You can add up to ${MAX_PHOTOS} photos.`)
      return
    }
    setPhotoBusy(true)
    try {
      const added = []
      for (const file of list.slice(0, room)) {
        const src = await compressPhoto(file)
        added.push({ src, caption: '', date: '', note: '' })
      }
      setPhotos((p) => [...p, ...added].slice(0, MAX_PHOTOS))
      if (list.length > room) setError(`Only the first ${room} photo(s) were added — you cannot have more than ${MAX_PHOTOS} in total.`)
    } catch {
      setError('Could not read one photo. Please try another photo (JPG/PNG is best).')
    } finally {
      setPhotoBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const buildDesign = () => ({
    type: 'love',
    name: name.trim(),
    creatorName: creatorName.trim(),
    password: password.trim(),
    hint: hint.trim(),
    signOff: signOff.trim(),
    photos,
    letters: letters.map((l) => ({ title: l.title.trim(), body: l.body.trim() }))
      .filter((l) => l.title || l.body),
    reasons,
    meetingDate: meetingDate ? new Date(meetingDate).toISOString() : '',
    music,
    musicFile,
    musicName,
    finalMessage: finalMessage.trim(),
  })

  const loadDesign = (d) => {
    if (!d || typeof d !== 'object') return
    stopMusic(); setPreviewing(false)
    setName(d.name || ''); setCreatorName(d.creatorName || '')
    setPassword(d.password || ''); setHint(d.hint || '')
    setSignOff(d.signOff || 'Only Yours.')
    setPhotos(Array.isArray(d.photos) ? d.photos.slice(0, MAX_PHOTOS) : [])
    setLetters(Array.isArray(d.letters) && d.letters.length
      ? d.letters.map((l) => ({ title: l.title || '', body: l.body || '' }))
      : [{ title: 'Open when…', body: '' }])
    setReasonsText(Array.isArray(d.reasons) ? d.reasons.join('\n') : '')
    setMeetingDate(d.meetingDate ? String(d.meetingDate).slice(0, 16) : '')
    setMusic(d.music || 'piano'); setMusicFile(d.musicFile || '')
    setMusicName(d.musicName || ''); setMusicSize(0)
    setFinalMessage(d.finalMessage || '')
    setResult(null); setError(''); setDraftMsg('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Draft opened from the dashboard arrives prefilled
  const loadedDraftRef = useRef(false)
  useEffect(() => {
    if (initialDraft?.design && !loadedDraftRef.current) {
      loadedDraftRef.current = true
      loadDesign(initialDraft.design)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const saveCurrentDraft = async () => {
    setError(''); setDraftMsg(''); setDraftBusy(true)
    try {
      const { draft, big } = await saveDraft(account, { id: editingDraftId, design: buildDesign() })
      setEditingDraftId(draft.id)
      setDraftMsg(big
        ? 'Draft saved 💖 (your photos/music are large, so the draft is large too — it will work, it may just load a little slowly.)'
        : 'Draft saved 💖 You will find it in "My drafts".')
    } catch (err) {
      setError(err.message || 'Could not save the draft.')
    } finally { setDraftBusy(false) }
  }

  const generate = async (e) => {
    e.preventDefault()
    setError('')
    setResult(null)
    setCopied(false)
    if (!name.trim()) return setError('Please enter the name of the person you are making this for.')
    if (!password.trim()) return setError('Please set a special key (password) — the surprise will open only when they enter it.')
    if (password.trim().length > 64) return setError('Please keep the special key a little shorter (up to 64 characters).')
    const cleanLetters = letters
      .map((l) => ({ title: l.title.trim(), body: l.body.trim() }))
      .filter((l) => l.title || l.body)
    if (!cleanLetters.length) return setError('Please keep at least one letter.')
    if (!finalMessage.trim()) return setError('Please do not leave the final message empty.')

    const design = buildDesign()
    stopMusic(); setPreviewing(false)
    setBusy(true)
    try {
      const res = await fetch(apiUrl(basePath), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ design }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.id) {
        throw new Error(data.error || 'Could not create the link. Please try again in a little while.')
      }
      const link = shareLink(basePath, data.id)
      setResult({ link, storage: data.storage })
      // Signed-in only (guests have no email to log); never logs the key
      if (account.user) {
        logActivity(account.client.current, account.user, 'generate_link', {
          publishedId: data.id, publishedLink: link,
          recipient: design.name || '', draftId: editingDraftId || '',
        })
      }
      if (account.user && editingDraftId) {
        saveDraft(account, { id: editingDraftId, design, published: { publishedId: data.id, publishedLink: link } })
          .catch(() => { /* draft update na ho to bhi link ban gaya hai */ })
      }
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
    } catch (err) {
      setError(err.message || 'Could not create the link. Please check your internet and try again.')
    } finally {
      setBusy(false)
    }
  }

  const copyLink = async () => {
    if (!result) return
    try {
      await navigator.clipboard.writeText(result.link)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = result.link
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const waText = result
    ? encodeURIComponent(`I have a little surprise for you${name.trim() ? ', ' + name.trim() : ''} 💖\n${result.link}\nYou will find the hint at the gate… 😉`)
    : ''

  return (
    <div className="creator">
      <Starfield />
      <Floaters n={16} />
      <Fliers n={3} />
      <form className="creator-card glass" onSubmit={generate} noValidate>
        <a className="creator-back" href={account.user ? `${basePath}/dashboard` : `${basePath}/login`}
          onClick={(e) => { e.preventDefault(); navigate(account.user ? '/dashboard' : '/login') }}>
          <ArrowLeft size={16} /> {account.user ? 'Dashboard' : 'Log in'}
        </a>
        <div className="big-heart" style={{ display: 'inline-block' }}><Heart /></div>
        <h1 style={{ fontSize: '2rem' }}>Create Your Love Link 💌</h1>
        <p className="sub" style={{ marginBottom: '1.2rem' }}>
          Design it with a name, photos and letters — then a short link will be created.
          Whoever you send it to will get the full surprise, with scratch photos, letters and a 3D museum.
        </p>

        <AccountBar account={account} navigate={navigate} />
        {account.user && editingDraftId && (
          <p className="account-note" role="status">✏️ You are editing a draft — tap "Save draft" below to save your changes.</p>
        )}

        <label className="field">
          <span>Name of the person this is for *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60}
            placeholder="For example: Priya" autoComplete="off" />
        </label>

        <label className="field">
          <span>Your name (shown in the chat)</span>
          <input value={creatorName} onChange={(e) => setCreatorName(e.target.value)} maxLength={60}
            placeholder="For example: Arjun" autoComplete="off" />
          <small>In the museum, your partner character will talk using your name — this is the name shown in the chat.</small>
        </label>

        <label className="field">
          <span>Special key (password) *</span>
          <input value={password} onChange={(e) => setPassword(e.target.value)} maxLength={64}
            placeholder="For example, a date or a number" autoComplete="off" />
          <small>This key is only for the person you send the link to — without it, the surprise will not open.</small>
        </label>

        <label className="field">
          <span>Hint for the key (shown to whoever opens the link)</span>
          <input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={120}
            placeholder="For example: the date we first met" autoComplete="off" />
          <small>The hint will be shown at the gate to help them remember the key.</small>
        </label>

        <label className="field">
          <span>Your sign-off</span>
          <input value={signOff} onChange={(e) => setSignOff(e.target.value)} maxLength={80}
            placeholder="Only Yours." autoComplete="off" />
        </label>

        <div className="field">
          <span>Photos (up to {MAX_PHOTOS}) — they will open when scratched</span>
          <div className="photo-grid">
            {photos.map((p, i) => (
              <div className="photo-item" key={i}>
                <img src={p.src} alt={p.caption || `Photo ${i + 1}`} />
                <input value={p.caption} maxLength={120} placeholder="Write a caption…"
                  aria-label={`Photo ${i + 1} caption`}
                  onChange={(e) => setPhotos((arr) => arr.map((x, k) => k === i ? { ...x, caption: e.target.value } : x))} />
                <button type="button" className="photo-remove" aria-label={`Remove photo ${i + 1}`}
                  onClick={() => setPhotos((arr) => arr.filter((_, k) => k !== i))}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <button type="button" className="photo-add" disabled={photoBusy}
                onClick={() => fileRef.current?.click()}>
                <ImagePlus size={28} />
                <b>{photoBusy ? 'Preparing photo…' : 'Add a photo'}</b>
                <small>{photos.length}/{MAX_PHOTOS} photos</small>
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden
            aria-label="Upload photos"
            onChange={(e) => addPhotos(e.target.files)} />
          <small>If you do not add photos, pretty gradient cards will open instead — that works too, but real photos feel extra special.</small>
        </div>

        <div className="field">
          <span>Letters — the “Open when…” ones</span>
          {letters.map((l, i) => (
            <div className="letter-edit" key={i}>
              <div className="letter-edit-head">
                <input value={l.title} maxLength={120} aria-label={`Letter ${i + 1} title`}
                  onChange={(e) => setLetters((arr) => arr.map((x, k) => k === i ? { ...x, title: e.target.value } : x))} />
                <button type="button" className="icon-btn" aria-label={`Remove letter ${i + 1}`}
                  onClick={() => setLetters((arr) => arr.filter((_, k) => k !== i))}>
                  <Trash2 size={15} />
                </button>
              </div>
              <textarea value={l.body} rows={4} maxLength={3000} aria-label={`Letter ${i + 1} body`}
                onChange={(e) => setLetters((arr) => arr.map((x, k) => k === i ? { ...x, body: e.target.value } : x))} />
            </div>
          ))}
          {letters.length < MAX_LETTERS && (
            <button type="button" className="btn btn-ghost small-btn"
              onClick={() => setLetters((arr) => [...arr, { title: 'Open when…', body: '' }])}>
              <Plus size={15} /> Add another letter
            </button>
          )}
        </div>

        <label className="field">
          <span>Reasons — one reason per line ({reasons.length} reasons)</span>
          <textarea value={reasonsText} rows={6} onChange={(e) => setReasonsText(e.target.value)} />
          <small>One reason will open with each tap. Add or remove as many as you like.</small>
        </label>

        <label className="field">
          <span>Date you next meet (optional)</span>
          <input type="datetime-local" value={meetingDate}
            onChange={(e) => setMeetingDate(e.target.value)} />
          <small>If you add a date, a countdown will run.</small>
        </label>

        <div className="field">
          <span>Background music — it will auto-play when the link opens 🎶</span>
          <div className="music-grid" role="radiogroup" aria-label="Choose background music">
            {MUSIC_PRESETS.map((p) => (
              <button type="button" key={p.id} role="radio" aria-checked={music === p.id}
                className={'music-card' + (music === p.id ? ' selected' : '')}
                onClick={() => pickMusic(p.id)}>
                <b>{p.label}</b>
                <small>{p.desc}</small>
              </button>
            ))}
          </div>
          <div className="music-upload">
            <input ref={musicRef} type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.webm,.flac" hidden
              onChange={(e) => addMusicFile(e.target.files?.[0])} />
            {!musicFile ? (
              <button type="button" className="btn btn-ghost small-btn"
                onClick={() => musicRef.current?.click()}>
                📁 Add music from your gallery
              </button>
            ) : (
              <div className="music-file-row">
                <span className="music-file-name">✅ Music added — 🎧 {musicName} ({(musicSize / 1024 / 1024).toFixed(1)} MB)</span>
                <button type="button" className="btn btn-ghost small-btn" onClick={removeMusicFile}>
                  <Trash2 size={14} /> Remove
                </button>
              </div>
            )}
            <small>
              {musicFile
                ? 'Your gallery music will play instead of the preset above.'
                : 'You can also add your own song from your device (up to 6 MB, MP3 is best). If you add one, it will play instead of the preset.'}
            </small>
          </div>
          {(musicFile || music !== 'none') && (
            <button type="button" className="btn btn-ghost small-btn" onClick={togglePreview}>
              {previewing ? '⏹ Stop preview' : '▶ Listen to preview'}
            </button>
          )}
          <small>The music you choose will play automatically on their link — no play button needed.</small>
        </div>

        <label className="field">
          <span>Final message</span>
          <textarea value={finalMessage} rows={5} maxLength={2000}
            onChange={(e) => setFinalMessage(e.target.value)} />
        </label>

        <div className="creator-preview" aria-label="Small preview">
          <Sparkles size={18} />
          <p>
            A surprise is ready for <b>{name.trim() || 'them'}</b> — {photos.length} photo
            {photos.length === 1 ? '' : 's'}, {letters.length} letters, {reasons.length} reasons,
            with scratch cards and a 3D museum. 💖
          </p>
          {photos[0] && <img src={photos[0].src} alt="" />}
        </div>

        {error && <div className="creator-error" role="alert">{error}</div>}

        {draftMsg && <div className="account-note" role="status">{draftMsg}</div>}
        {account.user && (
          <button type="button" className="btn btn-ghost creator-draft-save"
            onClick={saveCurrentDraft} disabled={draftBusy || busy || photoBusy}>
            {draftBusy ? 'Saving draft…' : editingDraftId ? '💾 Save draft (changes)' : '💾 Save draft'}
          </button>
        )}

        <button className="btn creator-generate" type="submit" disabled={busy || photoBusy}>
          <Link2 size={18} style={{ display: 'inline', marginRight: 7, verticalAlign: -3 }} />
          {busy ? 'Creating your link…' : 'Generate Link 💖'}
        </button>

        {result && (
          <div className="creator-result" ref={resultRef} role="status">
            <h2 style={{ fontSize: '1.6rem' }}>Your link is ready! 🎉</h2>
            <p>Send this link — and share the special key separately.</p>
            <div className="result-link">{result.link}</div>
            <div className="result-actions">
              <button type="button" className="btn" onClick={copyLink}>
                {copied ? <Check size={16} style={{ display: 'inline', marginRight: 6, verticalAlign: -3 }} /> : <Copy size={16} style={{ display: 'inline', marginRight: 6, verticalAlign: -3 }} />}
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
              <a className="btn btn-ghost" style={{ textDecoration: 'none' }}
                href={`https://wa.me/?text=${waText}`} target="_blank" rel="noreferrer">
                Send on WhatsApp
              </a>
              <a className="btn btn-ghost" style={{ textDecoration: 'none' }}
                href={result.link} target="_blank" rel="noreferrer">
                See it yourself 👀
              </a>
            </div>
            {result.storage === 'memory' && (
              <small className="result-note">Note: this is test mode right now (no database connected) — this link will stop working when the server restarts.</small>
            )}
          </div>
        )}
      </form>
    </div>
  )
}
