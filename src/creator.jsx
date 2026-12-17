import { useEffect, useMemo, useRef, useState } from 'react'
import { Heart, ImagePlus, Link2, Copy, Check, Trash2, Plus, Sparkles, ArrowLeft } from 'lucide-react'
import cfg from './config'
import { apiUrl, shareLink } from './routing'
import { Floaters } from './components'
import { Fliers, Starfield } from './decor'
import { MUSIC_PRESETS, startMusic, startUploadMusic, stopMusic } from './automusic'
import { useAccount, AccountBar, LoginModal, DraftsDashboard, saveDraft } from './account'

const MAX_PHOTOS = 10
const MAX_LETTERS = 10
const MAX_MUSIC_BYTES = 6 * 1024 * 1024 // 6 MB

// Resize/compress an uploaded photo in the browser so the design stays
// small enough for MongoDB: max ~900px on the long side, JPEG.
function compressPhoto(file) {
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

export function Creator({ basePath }) {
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
  const account = useAccount(basePath)
  const [showLogin, setShowLogin] = useState(false)
  const [showDrafts, setShowDrafts] = useState(false)
  const [editingDraftId, setEditingDraftId] = useState(null)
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
      setError('Music file choose karo — MP3, M4A, AAC, OGG ya WAV chalegi.')
      return
    }
    if (file.size > MAX_MUSIC_BYTES) {
      setError(`Music file bahut badi hai (${(file.size / 1024 / 1024).toFixed(1)} MB) — 6 MB tak ki file lagao, MP3 best rahegi.`)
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
    reader.onerror = () => setError('Music file padh nahi paya. Dusri file try karo.')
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
      setError('Photo file choose karo (JPG/PNG). Kuch phones ki HEIC photo yahan nahi khulti — screenshot leke wo upload kar do.')
      return
    }
    const room = MAX_PHOTOS - photos.length
    if (room <= 0) {
      setError(`Zyada se zyada ${MAX_PHOTOS} photos hi dal sakte ho.`)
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
      if (list.length > room) setError(`Sirf pehli ${room} photo li gayi — total ${MAX_PHOTOS} se zyada nahi ho sakti.`)
    } catch {
      setError('Ek photo padh nahi paya. Dusri photo try karo (JPG/PNG best rahegi).')
    } finally {
      setPhotoBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const buildDesign = () => ({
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

  const saveCurrentDraft = async () => {
    setError(''); setDraftMsg(''); setDraftBusy(true)
    try {
      const { draft, big } = await saveDraft(account, { id: editingDraftId, design: buildDesign() })
      setEditingDraftId(draft.id)
      setDraftMsg(big
        ? 'Draft save ho gaya 💖 (photos/music bade hain, isliye draft bhi bada hai — chalega, bas load thoda slow ho sakta hai.)'
        : 'Draft save ho gaya 💖 "Mere drafts" me milega.')
    } catch (err) {
      setError(err.message || 'Draft save nahi hua.')
    } finally { setDraftBusy(false) }
  }

  const generate = async (e) => {
    e.preventDefault()
    setError('')
    setResult(null)
    setCopied(false)
    if (!name.trim()) return setError('Jiske liye bana rahe ho, uska naam likho.')
    if (!password.trim()) return setError('Ek special key (password) rakho — wahi dalne par surprise khulega.')
    if (password.trim().length > 64) return setError('Special key thodi chhoti rakho (64 characters tak).')
    const cleanLetters = letters
      .map((l) => ({ title: l.title.trim(), body: l.body.trim() }))
      .filter((l) => l.title || l.body)
    if (!cleanLetters.length) return setError('Kam se kam ek letter to rakho.')
    if (!finalMessage.trim()) return setError('Aakhri message khaali mat chhodo.')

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
        throw new Error(data.error || 'Link nahi ban paya. Thodi der baad phir try karo.')
      }
      const link = shareLink(basePath, data.id)
      setResult({ link, storage: data.storage })
      if (account.user && editingDraftId) {
        saveDraft(account, { id: editingDraftId, design, published: { publishedId: data.id, publishedLink: link } })
          .catch(() => { /* draft update na ho to bhi link ban gaya hai */ })
      }
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
    } catch (err) {
      setError(err.message || 'Link nahi ban paya. Internet check karke phir try karo.')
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
    ? encodeURIComponent(`Tumhare liye ek chhota sa surprise hai ${name.trim() ? name.trim() + ' ' : ''}💖\n${result.link}\nHint gate par milega… 😉`)
    : ''

  return (
    <div className="creator">
      <Starfield />
      <Floaters n={16} />
      <Fliers n={3} />
      <form className="creator-card glass" onSubmit={generate} noValidate>
        <a className="creator-back" href={basePath || '/'}><ArrowLeft size={16} /> Wapas</a>
        <div className="big-heart" style={{ display: 'inline-block' }}><Heart /></div>
        <h1 style={{ fontSize: '2rem' }}>Apna Love Link Banao 💌</h1>
        <p className="sub" style={{ marginBottom: '1.2rem' }}>
          Naam, photos aur letters design karo — phir ek chhota sa link banega.
          Wo link jise bhejoge, use scratch photos, letters aur 3D museum wala poora surprise milega.
        </p>

        <AccountBar account={account}
          onLogin={() => setShowLogin(true)}
          onDrafts={() => setShowDrafts(true)} />
        {account.user && editingDraftId && (
          <p className="account-note" role="status">✏️ Draft edit kar rahe ho — badlaav save karne ke liye neeche "Draft save karo" dabao.</p>
        )}

        <label className="field">
          <span>Jiske liye bana rahe ho, uska naam *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60}
            placeholder="Jaise: Priya" autoComplete="off" />
        </label>

        <label className="field">
          <span>Tumhara naam (jo chat me dikhega)</span>
          <input value={creatorName} onChange={(e) => setCreatorName(e.target.value)} maxLength={60}
            placeholder="Jaise: Arjun" autoComplete="off" />
          <small>Museum me tumhara saathi character tumhare naam se baat karega — chat me yahi naam aayega.</small>
        </label>

        <label className="field">
          <span>Special key (password) *</span>
          <input value={password} onChange={(e) => setPassword(e.target.value)} maxLength={64}
            placeholder="Jaise koi date ya number" autoComplete="off" />
          <small>Ye key sirf jise link bhejoge uske liye hai — bina iske surprise nahi khulega.</small>
        </label>

        <label className="field">
          <span>Key ka hint (jo link kholega use dikhega)</span>
          <input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={120}
            placeholder="Jaise: hamari pehli mulaqat ki date" autoComplete="off" />
          <small>Hint gate par dikhega taaki use key yaad aa jaye.</small>
        </label>

        <label className="field">
          <span>Tumhara sign-off</span>
          <input value={signOff} onChange={(e) => setSignOff(e.target.value)} maxLength={80}
            placeholder="Only Yours." autoComplete="off" />
        </label>

        <div className="field">
          <span>Photos (zyada se zyada {MAX_PHOTOS}) — scratch karne par khulengi</span>
          <div className="photo-grid">
            {photos.map((p, i) => (
              <div className="photo-item" key={i}>
                <img src={p.src} alt={p.caption || `Photo ${i + 1}`} />
                <input value={p.caption} maxLength={120} placeholder="Caption likho…"
                  aria-label={`Photo ${i + 1} caption`}
                  onChange={(e) => setPhotos((arr) => arr.map((x, k) => k === i ? { ...x, caption: e.target.value } : x))} />
                <button type="button" className="photo-remove" aria-label={`Photo ${i + 1} hatao`}
                  onClick={() => setPhotos((arr) => arr.filter((_, k) => k !== i))}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <button type="button" className="photo-add" disabled={photoBusy}
                onClick={() => fileRef.current?.click()}>
                <ImagePlus size={28} />
                <b>{photoBusy ? 'Photo taiyaar ho rahi hai…' : 'Photo add karo'}</b>
                <small>{photos.length}/{MAX_PHOTOS} photos</small>
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden
            aria-label="Photos upload karo"
            onChange={(e) => addPhotos(e.target.files)} />
          <small>Photo nahi daloge to sundar gradient wale cards khulenge — chalega, lekin asli photo ka maza alag hai.</small>
        </div>

        <div className="field">
          <span>Letters — “Open when…” wale</span>
          {letters.map((l, i) => (
            <div className="letter-edit" key={i}>
              <div className="letter-edit-head">
                <input value={l.title} maxLength={120} aria-label={`Letter ${i + 1} title`}
                  onChange={(e) => setLetters((arr) => arr.map((x, k) => k === i ? { ...x, title: e.target.value } : x))} />
                <button type="button" className="icon-btn" aria-label={`Letter ${i + 1} hatao`}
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
              <Plus size={15} /> Ek aur letter
            </button>
          )}
        </div>

        <label className="field">
          <span>Reasons — ek line me ek reason ({reasons.length} reasons)</span>
          <textarea value={reasonsText} rows={6} onChange={(e) => setReasonsText(e.target.value)} />
          <small>Har tap par ek reason khulega. Chaho to kam-zyada kar lo.</small>
        </label>

        <label className="field">
          <span>Agli mulaqat ki date (optional)</span>
          <input type="datetime-local" value={meetingDate}
            onChange={(e) => setMeetingDate(e.target.value)} />
          <small>Date doge to countdown chalega.</small>
        </label>

        <div className="field">
          <span>Background music — link khulte hi auto-play hoga 🎶</span>
          <div className="music-grid" role="radiogroup" aria-label="Background music choose karo">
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
                📁 Apni gallery se music lagao
              </button>
            ) : (
              <div className="music-file-row">
                <span className="music-file-name">✅ Music add ho gaya — 🎧 {musicName} ({(musicSize / 1024 / 1024).toFixed(1)} MB)</span>
                <button type="button" className="btn btn-ghost small-btn" onClick={removeMusicFile}>
                  <Trash2 size={14} /> Hatao
                </button>
              </div>
            )}
            <small>
              {musicFile
                ? 'Tumhari gallery wala music hi bajega — upar wale preset ki jagah yahi chalega.'
                : 'Device se apna gaana bhi laga sakte ho (6 MB tak, MP3 best). Laga diya to preset ki jagah wahi bajega.'}
            </small>
          </div>
          {(musicFile || music !== 'none') && (
            <button type="button" className="btn btn-ghost small-btn" onClick={togglePreview}>
              {previewing ? '⏹ Preview band karo' : '▶ Sun kar dekho'}
            </button>
          )}
          <small>Jo music choose karoge, wahi uske link par apne aap bajega — koi play button nahi dabana padega.</small>
        </div>

        <label className="field">
          <span>Aakhri message</span>
          <textarea value={finalMessage} rows={5} maxLength={2000}
            onChange={(e) => setFinalMessage(e.target.value)} />
        </label>

        <div className="creator-preview" aria-label="Chhota preview">
          <Sparkles size={18} />
          <p>
            <b>{name.trim() || 'Uske'}</b> ke liye surprise taiyaar hai — {photos.length} photo
            {photos.length === 1 ? '' : 's'}, {letters.length} letters, {reasons.length} reasons,
            scratch cards aur 3D museum ke saath. 💖
          </p>
          {photos[0] && <img src={photos[0].src} alt="" />}
        </div>

        {error && <div className="creator-error" role="alert">{error}</div>}

        {draftMsg && <div className="account-note" role="status">{draftMsg}</div>}
        {account.user && (
          <button type="button" className="btn btn-ghost creator-draft-save"
            onClick={saveCurrentDraft} disabled={draftBusy || busy || photoBusy}>
            {draftBusy ? 'Draft save ho raha hai…' : editingDraftId ? '💾 Draft save karo (badlaav)' : '💾 Draft save karo'}
          </button>
        )}

        <button className="btn creator-generate" type="submit" disabled={busy || photoBusy}>
          <Link2 size={18} style={{ display: 'inline', marginRight: 7, verticalAlign: -3 }} />
          {busy ? 'Link ban raha hai…' : 'Link Generate Karo 💖'}
        </button>

        {result && (
          <div className="creator-result" ref={resultRef} role="status">
            <h2 style={{ fontSize: '1.6rem' }}>Link ban gaya! 🎉</h2>
            <p>Ye link bhej do — aur special key alag se bata dena.</p>
            <div className="result-link">{result.link}</div>
            <div className="result-actions">
              <button type="button" className="btn" onClick={copyLink}>
                {copied ? <Check size={16} style={{ display: 'inline', marginRight: 6, verticalAlign: -3 }} /> : <Copy size={16} style={{ display: 'inline', marginRight: 6, verticalAlign: -3 }} />}
                {copied ? 'Copy ho gaya!' : 'Link Copy Karo'}
              </button>
              <a className="btn btn-ghost" style={{ textDecoration: 'none' }}
                href={`https://wa.me/?text=${waText}`} target="_blank" rel="noreferrer">
                WhatsApp par bhejo
              </a>
              <a className="btn btn-ghost" style={{ textDecoration: 'none' }}
                href={result.link} target="_blank" rel="noreferrer">
                Khud dekh lo 👀
              </a>
            </div>
            {result.storage === 'memory' && (
              <small className="result-note">Note: abhi test mode hai (database juda nahi hai) — server restart hote hi ye link kaam nahi karega.</small>
            )}
          </div>
        )}
      </form>
      {showLogin && (
        <LoginModal account={account} basePath={basePath} onClose={() => setShowLogin(false)} />
      )}
      {showDrafts && account.user && (
        <DraftsDashboard account={account} basePath={basePath}
          currentDesign={buildDesign}
          onEditing={setEditingDraftId}
          onOpen={(draft) => { loadDesign(draft.content?.design); setShowDrafts(false) }}
          onClose={() => setShowDrafts(false)} />
      )}
    </div>
  )
}
