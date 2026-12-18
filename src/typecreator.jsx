// Shared creator for Friendship / Anniversary link types (Birthday has
// its own). Same flow: design -> save draft -> publish short /s/<id> link.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Copy, ImagePlus, Link2, Plus, Trash2 } from 'lucide-react'
import { apiUrl, shareLink } from './routing'
import { Floaters } from './components'
import { Fliers, Starfield } from './decor'
import { MUSIC_PRESETS, startMusic, startUploadMusic, stopMusic } from './automusic'
import { AccountBar, saveDraft, logActivity } from './account'
import { compressPhoto, MAX_PHOTOS, MAX_MUSIC_BYTES } from './creator'
import { hasSpecialKey } from './config'

export const themeVars = (t) => ({
  '--bd-a': t.a, '--bd-b': t.b, '--bd-c': t.c, '--bd-deep': t.deep, '--bd-soft': t.soft,
})

export function TypeCreator({ spec, basePath, account, navigate, initialDraft }) {
  const needsKey = hasSpecialKey(spec.type)
  const themeFor = (id) => spec.themes.find((t) => t.id === id) || spec.themes[0]
  const [name, setName] = useState('')
  const [creatorName, setCreatorName] = useState('')
  const [password, setPassword] = useState('')
  const [hint, setHint] = useState('')
  const [signOff, setSignOff] = useState(spec.defaultSignOff)
  const [theme, setTheme] = useState(spec.themes[0].id)
  const [welcomeMessage, setWelcomeMessage] = useState('')
  const [specialMessage, setSpecialMessage] = useState('') // promise / vow
  const [extra, setExtra] = useState(() => Object.fromEntries(spec.extraFields.map((f) => [f.key, ''])))
  const [photos, setPhotos] = useState([])
  const [cards, setCards] = useState(() => spec.defaultCards.map((w) => ({ ...w })))
  const [cards2, setCards2] = useState(() => (spec.defaultCards2 || []).map((w) => ({ ...w })))
  const [qualitiesText, setQualitiesText] = useState(() => spec.defaultQualities.join('\n'))
  const [quiz, setQuiz] = useState(() => (spec.quiz?.defaults || []).map((d) => ({ ...d, wrong: [...d.wrong] })))
  const [finalMessage, setFinalMessage] = useState(spec.defaultFinal)
  const [music, setMusic] = useState(spec.defaultMusic)
  const [musicFile, setMusicFile] = useState('')
  const [musicName, setMusicName] = useState('')
  const [musicSize, setMusicSize] = useState(0)
  const [previewing, setPreviewing] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [copied, setCopied] = useState(false)
  const [editingDraftId, setEditingDraftId] = useState(initialDraft?.id || null)
  const [draftMsg, setDraftMsg] = useState('')
  const [draftBusy, setDraftBusy] = useState(false)
  const fileRef = useRef(null)
  const musicRef = useRef(null)
  const resultRef = useRef(null)
  const t = themeFor(theme)

  useEffect(() => () => stopMusic(), [])
  const qualities = useMemo(
    () => qualitiesText.split('\n').map((r) => r.trim()).filter(Boolean), [qualitiesText])

  const togglePreview = () => {
    if (previewing) { stopMusic(); setPreviewing(false) }
    else if (musicFile) { startUploadMusic(musicFile, music); setPreviewing(true) }
    else if (music !== 'none') { startMusic(music); setPreviewing(true) }
  }
  const pickMusic = (id) => {
    setMusic(id)
    if (previewing && !musicFile) {
      if (id === 'none') { stopMusic(); setPreviewing(false) } else startMusic(id)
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
    if (!typeOk) return setError('Please choose a music file — MP3, M4A, AAC, OGG or WAV will work.')
    if (file.size > MAX_MUSIC_BYTES) {
      return setError(`This music file is too big (${(file.size / 1024 / 1024).toFixed(1)} MB) — please use a file up to 6 MB. MP3 is best.`)
    }
    const reader = new FileReader()
    reader.onload = () => {
      stopMusic(); setPreviewing(false)
      let dataUrl = String(reader.result || '')
      if (mimeByExt[ext] && !dataUrl.startsWith('data:audio/')) {
        dataUrl = dataUrl.replace(/^data:[^;,]*/, 'data:' + mimeByExt[ext])
      }
      setMusicFile(dataUrl); setMusicName(file.name.slice(0, 120)); setMusicSize(file.size)
    }
    reader.onerror = () => setError('Could not read that music file. Please try another file.')
    reader.readAsDataURL(file)
  }
  const removeMusicFile = () => {
    stopMusic(); setPreviewing(false); setMusicFile(''); setMusicName(''); setMusicSize(0)
  }

  const addPhotos = async (files) => {
    setError('')
    const list = [...files].filter((f) => f.type.startsWith('image/'))
    if (!list.length) {
      return setError('Please choose a photo file (JPG/PNG). HEIC photos from some phones do not open here — take a screenshot and upload that instead.')
    }
    const room = MAX_PHOTOS - photos.length
    if (room <= 0) return setError(`You can add up to ${MAX_PHOTOS} photos.`)
    setPhotoBusy(true)
    try {
      const added = []
      for (const file of list.slice(0, room)) {
        added.push({ src: await compressPhoto(file), caption: '', date: '', note: '' })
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

  const cleanCards = (arr) => arr
    .map((w) => ({ title: w.title.trim(), body: w.body.trim() }))
    .filter((w) => w.title || w.body)

  const buildDesign = () => {
    const d = {
      type: spec.type,
      name: name.trim(),
      creatorName: creatorName.trim(),
      password: needsKey ? password.trim() : '',
      hint: needsKey ? hint.trim() : '',
      signOff: signOff.trim(),
      theme,
      welcomeMessage: welcomeMessage.trim(),
      photos,
      letters: cleanCards(cards),
      reasons: qualities.slice(0, 12),
      music, musicFile, musicName,
      finalMessage: finalMessage.trim(),
    }
    d[spec.specialKey] = specialMessage.trim()
    for (const f of spec.extraFields) {
      d[f.key] = f.type === 'number'
        ? (extra[f.key] === '' ? '' : Number(extra[f.key]))
        : extra[f.key]
    }
    if (spec.cards2Key) d[spec.cards2Key] = cleanCards(cards2)
    if (spec.quiz) {
      d.quiz = quiz.slice(0, spec.quiz.max).map((item) => ({
        q: item.q.trim(), correct: item.correct.trim(),
        wrong: [item.wrong[0]?.trim() || '', item.wrong[1]?.trim() || ''],
        punishment: (item.punishment || '').trim(), hint: (item.hint || '').trim(),
      })).filter((item) => item.q && item.correct)
    }
    return d
  }

  const loadDesign = (d) => {
    if (!d || typeof d !== 'object') return
    stopMusic(); setPreviewing(false)
    setName(d.name || ''); setCreatorName(d.creatorName || '')
    setPassword(d.password || ''); setHint(d.hint || '')
    setSignOff(d.signOff || spec.defaultSignOff)
    setTheme(themeFor(d.theme).id)
    setWelcomeMessage(d.welcomeMessage || '')
    setSpecialMessage(d[spec.specialKey] || '')
    setExtra(Object.fromEntries(spec.extraFields.map((f) => [
      f.key, d[f.key] === '' || d[f.key] == null ? '' : String(d[f.key]),
    ])))
    setPhotos(Array.isArray(d.photos) ? d.photos.slice(0, MAX_PHOTOS) : [])
    setCards(Array.isArray(d.letters) && d.letters.length
      ? d.letters.map((l) => ({ title: l.title || '', body: l.body || '' }))
      : spec.defaultCards.map((w) => ({ ...w })))
    if (spec.cards2Key) {
      setCards2(Array.isArray(d[spec.cards2Key]) && d[spec.cards2Key].length
        ? d[spec.cards2Key].map((l) => ({ title: l.title || '', body: l.body || '' }))
        : (spec.defaultCards2 || []).map((w) => ({ ...w })))
    }
    setQualitiesText(Array.isArray(d.reasons) && d.reasons.length
      ? d.reasons.join('\n') : spec.defaultQualities.join('\n'))
    if (spec.quiz) {
      setQuiz(Array.isArray(d.quiz) && d.quiz.length
        ? d.quiz.slice(0, spec.quiz.max).map((item, i) => {
            const def = spec.quiz.defaults[i % spec.quiz.defaults.length]
            const wrong = Array.isArray(item.wrong) ? item.wrong : [item.wrong1, item.wrong2]
            return {
              q: item.q || def.q, correct: item.correct || def.correct,
              wrong: [wrong[0] || def.wrong[0], wrong[1] || def.wrong[1]],
              punishment: item.punishment || '', hint: item.hint || '',
            }
          })
        : spec.quiz.defaults.map((dflt) => ({ ...dflt, wrong: [...dflt.wrong] })))
    }
    setMusic(d.music || spec.defaultMusic); setMusicFile(d.musicFile || '')
    setMusicName(d.musicName || ''); setMusicSize(0)
    setFinalMessage(d.finalMessage || '')
    setResult(null); setError(''); setDraftMsg('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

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
        ? `Draft saved ${spec.emoji} (your photos/music are large, so the draft is large too — it will work, it may just load a little slowly.)`
        : `Draft saved ${spec.emoji} You will find it in "My drafts" on your dashboard.`)
    } catch (err) {
      setError(err.message || 'Could not save the draft.')
    } finally { setDraftBusy(false) }
  }

  const generate = async (e) => {
    e.preventDefault()
    setError(''); setResult(null); setCopied(false)
    if (!name.trim()) return setError(spec.nameError)
    if (needsKey && !password.trim()) return setError('Please set a special key (password) — the surprise will open only when they enter it.')
    if (needsKey && password.trim().length > 64) return setError('Please keep the special key a little shorter (up to 64 characters).')
    for (const f of spec.extraFields) {
      if (f.type === 'number' && extra[f.key] !== '' &&
          (!Number.isInteger(Number(extra[f.key])) || Number(extra[f.key]) < f.min || Number(extra[f.key]) > f.max)) {
        return setError(f.error)
      }
    }
    if (!cards.some((w) => w.title.trim() || w.body.trim())) return setError(spec.cardsError)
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
      if (account.user) {
        logActivity(account.client.current, account.user, 'generate_link', {
          type: spec.type, publishedId: data.id, publishedLink: link,
          recipient: design.name || '', draftId: editingDraftId || '',
        })
      }
      if (account.user && editingDraftId) {
        saveDraft(account, { id: editingDraftId, design, published: { publishedId: data.id, publishedLink: link } })
          .catch(() => { /* link ban gaya hai, draft update best-effort */ })
      }
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
    } catch (err) {
      setError(err.message || 'Could not create the link. Please check your internet and try again.')
    } finally { setBusy(false) }
  }

  const copyLink = async () => {
    if (!result) return
    try { await navigator.clipboard.writeText(result.link) } catch {
      const ta = document.createElement('textarea')
      ta.value = result.link
      document.body.appendChild(ta); ta.select()
      document.execCommand('copy'); ta.remove()
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const waText = result ? encodeURIComponent(needsKey
    ? spec.waText(name.trim(), result.link)
    : spec.waText(name.trim(), result.link).replace(/\nYou will find the hint at the gate… 😉$/, '')) : ''
  const Art = spec.Art

  const cardsEditor = (label, arr, setArr, max, addLabel) => (
    <div className="field">
      <span>{label}</span>
      {arr.map((w, i) => (
        <div className="letter-edit" key={i}>
          <div className="letter-edit-head">
            <input value={w.title} maxLength={120} aria-label={`${label} ${i + 1} title`}
              onChange={(e) => setArr((a) => a.map((x, k) => k === i ? { ...x, title: e.target.value } : x))} />
            <button type="button" className="icon-btn" aria-label={`Remove item ${i + 1}`}
              onClick={() => setArr((a) => a.filter((_, k) => k !== i))}>
              <Trash2 size={15} />
            </button>
          </div>
          <textarea value={w.body} rows={4} maxLength={3000} aria-label={`${label} ${i + 1} body`}
            onChange={(e) => setArr((a) => a.map((x, k) => k === i ? { ...x, body: e.target.value } : x))} />
        </div>
      ))}
      {arr.length < max && (
        <button type="button" className="btn btn-ghost small-btn"
          onClick={() => setArr((a) => [...a, { title: spec.newCardTitle, body: '' }])}>
          <Plus size={15} /> {addLabel}
        </button>
      )}
    </div>
  )

  return (
    <div className="creator bd-creator" style={themeVars(t)}>
      <Starfield />
      <Floaters n={16} />
      <Fliers n={3} />
      <form className="creator-card glass" onSubmit={generate} noValidate>
        <a className="creator-back" href={account.user ? `${basePath}/dashboard` : `${basePath}/login`}
          onClick={(e) => { e.preventDefault(); navigate(account.user ? '/dashboard' : '/login') }}>
          <ArrowLeft size={16} /> {account.user ? 'Dashboard' : 'Log in'}
        </a>
        <div className="bd-creator-art"><Art /></div>
        <h1 style={{ fontSize: '2rem' }}>{spec.title}</h1>
        <p className="sub" style={{ marginBottom: '1.2rem' }}>{spec.intro}</p>

        <AccountBar account={account} navigate={navigate} />
        {account.user && editingDraftId && (
          <p className="account-note" role="status">✏️ You are editing a draft — tap "Save draft" below to save your changes.</p>
        )}

        <label className="field">
          <span>{spec.nameLabel} *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60}
            placeholder={spec.namePlaceholder} autoComplete="off" />
        </label>

        <label className="field">
          <span>Your name (the sender)</span>
          <input value={creatorName} onChange={(e) => setCreatorName(e.target.value)} maxLength={60}
            placeholder="For example: Arjun" autoComplete="off" />
          <small>{spec.senderSmall}</small>
        </label>

        {spec.extraFields.length > 0 && (
          <div className="bd-two-col">
            {spec.extraFields.map((f) => (
              <label className="field" key={f.key}>
                <span>{f.label}</span>
                <input type={f.type} min={f.min} max={f.max} value={extra[f.key]}
                  placeholder={f.placeholder}
                  onChange={(e) => setExtra((x) => ({ ...x, [f.key]: e.target.value }))} />
                <small>{f.small}</small>
              </label>
            ))}
          </div>
        )}

        <div className="field">
          <span>{spec.themeLabel}</span>
          <div className="bd-theme-grid" role="radiogroup" aria-label="Choose a theme">
            {spec.themes.map((th) => (
              <button type="button" key={th.id} role="radio" aria-checked={theme === th.id}
                className={'bd-theme-card' + (theme === th.id ? ' selected' : '')}
                style={{ background: `linear-gradient(135deg, ${th.soft}, ${th.b})`, borderColor: theme === th.id ? th.a : undefined }}
                onClick={() => setTheme(th.id)}>
                <i aria-hidden="true" style={{ background: `linear-gradient(135deg, ${th.a}, ${th.c})` }} />
                <b>{th.label}</b>
                <small>{th.desc}</small>
              </button>
            ))}
          </div>
        </div>

        {needsKey && (<>
        <label className="field">
          <span>Special key (password) *</span>
          <input value={password} onChange={(e) => setPassword(e.target.value)} maxLength={64}
            placeholder="For example, a date or a number" autoComplete="off" />
          <small>{spec.keySmall}</small>
        </label>

        <label className="field">
          <span>Hint for the key (shown to whoever opens the link)</span>
          <input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={120}
            placeholder={spec.hintPlaceholder} autoComplete="off" />
          <small>The hint will be shown at the gate to help them remember the key.</small>
        </label>
        </>)}

        <label className="field">
          <span>Welcome message (optional)</span>
          <textarea value={welcomeMessage} rows={3} maxLength={500}
            placeholder={spec.welcomePlaceholder}
            onChange={(e) => setWelcomeMessage(e.target.value)} />
          <small>{spec.welcomeSmall}</small>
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
            aria-label="Upload photos" onChange={(e) => addPhotos(e.target.files)} />
          <small>{spec.photosSmall}</small>
        </div>

        {cardsEditor(spec.cardsLabel, cards, setCards, 8, spec.addCardLabel)}
        {spec.cards2Key && cardsEditor(spec.cards2Label, cards2, setCards2, 8, spec.addCard2Label)}

        <label className="field">
          <span>{spec.qualitiesLabel} ({Math.min(qualities.length, 12)})</span>
          <textarea value={qualitiesText} rows={6} onChange={(e) => setQualitiesText(e.target.value)} />
          <small>{spec.qualitiesSmall}</small>
        </label>

        {spec.quiz && (
          <div className="field">
            <span>{spec.quiz.label}</span>
            <small style={{ display: 'block', marginBottom: '.6rem' }}>{spec.quiz.small}</small>
            {quiz.map((item, i) => (
              <div className="letter-edit quiz-edit" key={i}>
                <div className="letter-edit-head">
                  <input value={item.q} maxLength={160} aria-label={`Question ${i + 1}`}
                    placeholder={`Question ${i + 1}`}
                    onChange={(e) => setQuiz((a) => a.map((x, k) => k === i ? { ...x, q: e.target.value } : x))} />
                  <button type="button" className="icon-btn" aria-label={`Remove question ${i + 1}`}
                    onClick={() => setQuiz((a) => a.filter((_, k) => k !== i))}>
                    <Trash2 size={15} />
                  </button>
                </div>
                <input value={item.correct} maxLength={120} aria-label={`Question ${i + 1} correct answer`}
                  placeholder="✅ Correct answer"
                  onChange={(e) => setQuiz((a) => a.map((x, k) => k === i ? { ...x, correct: e.target.value } : x))} />
                <div className="bd-two-col">
                  {[0, 1].map((w) => (
                    <input key={w} value={item.wrong[w]} maxLength={120}
                      aria-label={`Question ${i + 1} wrong option ${w + 1}`}
                      placeholder={`Funny wrong option ${w + 1}`}
                      onChange={(e) => setQuiz((a) => a.map((x, k) => k === i
                        ? { ...x, wrong: x.wrong.map((y, j) => j === w ? e.target.value : y) } : x))} />
                  ))}
                </div>
                <input value={item[spec.quiz.extraKey] || ''} maxLength={200}
                  aria-label={spec.quiz.extraLabel} placeholder={spec.quiz.extraPlaceholder}
                  onChange={(e) => setQuiz((a) => a.map((x, k) => k === i ? { ...x, [spec.quiz.extraKey]: e.target.value } : x))} />
              </div>
            ))}
            {quiz.length < spec.quiz.max && (
              <button type="button" className="btn btn-ghost small-btn"
                onClick={() => setQuiz((a) => [...a, {
                  q: '', correct: '', wrong: ['', ''], punishment: '', hint: '',
                }])}>
                <Plus size={15} /> Add another question
              </button>
            )}
            {quiz.length === 0 && (
              <small>No questions — ready-made questions will be used in the game automatically.</small>
            )}
          </div>
        )}

        <label className="field">
          <span>{spec.specialLabel}</span>
          <textarea value={specialMessage} rows={3} maxLength={500}
            placeholder={spec.specialPlaceholder}
            onChange={(e) => setSpecialMessage(e.target.value)} />
          <small>{spec.specialSmall}</small>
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
                : 'You can also add your own song from your device (up to 6 MB, MP3 is best).'}
            </small>
          </div>
          {(musicFile || music !== 'none') && (
            <button type="button" className="btn btn-ghost small-btn" onClick={togglePreview}>
              {previewing ? '⏹ Stop preview' : '▶ Listen to preview'}
            </button>
          )}
        </div>

        <label className="field">
          <span>Final message</span>
          <textarea value={finalMessage} rows={5} maxLength={2000}
            onChange={(e) => setFinalMessage(e.target.value)} />
        </label>

        <label className="field">
          <span>Your sign-off</span>
          <input value={signOff} onChange={(e) => setSignOff(e.target.value)} maxLength={80}
            placeholder={spec.defaultSignOff} autoComplete="off" />
        </label>

        <div className="creator-preview bd-preview" aria-label="Small preview">
          <span style={{ fontSize: '1.4rem' }} aria-hidden="true">{spec.emoji}</span>
          <p>{spec.preview(name.trim(), photos.length, cards.length, Math.min(qualities.length, 12))}</p>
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

        <button className="btn creator-generate bd-generate" type="submit" disabled={busy || photoBusy}>
          <Link2 size={18} style={{ display: 'inline', marginRight: 7, verticalAlign: -3 }} />
          {busy ? 'Creating your link…' : spec.generateLabel}
        </button>

        {result && (
          <div className="creator-result" ref={resultRef} role="status">
            <h2 style={{ fontSize: '1.6rem' }}>{spec.resultTitle}</h2>
            <p>Send this link — and share the special key separately.</p>
            <div className="result-link">{result.link}</div>
            <div className="result-actions">
              <button type="button" className="btn" onClick={copyLink}>
                {copied
                  ? <Check size={16} style={{ display: 'inline', marginRight: 6, verticalAlign: -3 }} />
                  : <Copy size={16} style={{ display: 'inline', marginRight: 6, verticalAlign: -3 }} />}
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
        <p className="bd-creator-foot">{spec.foot}</p>
      </form>
    </div>
  )
}
