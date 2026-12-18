// Anniversary Link type: creator (shared TypeCreator) + recipient journey.
// Design: { type:'anniversary', name, creatorName, password, hint, signOff,
//   years, togetherSince, theme, welcomeMessage, vowMessage, photos[],
//   letters[] (love notes), milestones[], reasons[] (reasons I love you),
//   music, musicFile, musicName, finalMessage }
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
const AnniversaryGame = lazy(() => import('./games3d').then((m) => ({ default: m.AnniversaryGame })))
import { ANNIVERSARY_QUIZ_DEFAULTS } from './quiz'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import cfg from './config'
import { Confetti } from './birthday'
import { ScratchCard, PhotoArt, RevealAllNote, captionFor } from './scratch'
import { TypeCreator, themeVars } from './typecreator'

export const ANNIVERSARY_THEMES = [
  { id: 'rose-gold', label: '🌹 Rose Gold', desc: 'Soft rose with a golden glow',
    a: '#e7548f', b: '#f9c5d5', c: '#e8b26a', deep: '#7c2d4e', soft: '#fff5f8' },
  { id: 'royal-purple', label: '👑 Royal Purple', desc: 'Deep royal purple elegance',
    a: '#7c3aed', b: '#c4b5fd', c: '#f0abfc', deep: '#3b1470', soft: '#f5f0ff' },
  { id: 'classic-red', label: '❤️ Classic Red', desc: 'Timeless deep red romance',
    a: '#dc2626', b: '#fca5a5', c: '#fbbf24', deep: '#7f1d1d', soft: '#fff5f5' },
  { id: 'pearl-white', label: '🤍 Pearl White', desc: 'Pearl white with champagne gold',
    a: '#c29a5b', b: '#f3e5cf', c: '#e8a2bf', deep: '#6b4e1e', soft: '#fffdf7' },
]
export const anniversaryThemeFor = (id) =>
  ANNIVERSARY_THEMES.find((t) => t.id === id) || ANNIVERSARY_THEMES[0]

const DEFAULT_NOTES = [
  { title: 'To my favourite person 💌', body: 'Another year of us — and somehow I love you more than I did at the start.\n\nThank you for choosing me, every single day.' },
  { title: 'Remember when… 🌙', body: 'Remember our first long talk, when neither of us wanted the night to end?\n\nI still feel that same spark, every time you smile at me.' },
  { title: 'A promise, again 💍', body: 'I would find you and choose you in every lifetime.\n\nHappy anniversary, my love. Here is to forever.' },
]
const DEFAULT_MILESTONES = [
  { title: 'The day we met ✨', body: 'The day everything quietly changed — I just did not know it yet.' },
  { title: 'Our first adventure 🌍', body: 'Laughter, wrong turns, and the feeling that anywhere is home with you.' },
  { title: 'Today 💖', body: 'Still my favourite person. Still my favourite story. Happy anniversary.' },
]
const DEFAULT_QUALITIES = [
  'Your smile is my home', 'You make ordinary days magical', 'Your hand fits mine perfectly',
  'You believe in me always', 'Every laugh is better with you', 'You are my calm and my spark',
  'I would choose you again', 'Forever sounds beautiful with you',
]

export const ANNIVERSARY_STEPS = [
  { id: 'welcome', label: 'Welcome' },
  { id: 'counter', label: 'Our Days' },
  { id: 'memories', label: 'Memories' },
  { id: 'notes', label: 'Love Notes' },
  { id: 'timeline', label: 'Our Story' },
  { id: 'dilsafar', label: '3D Dil Safar' },
  { id: 'vow', label: 'My Vow' },
  { id: 'final', label: 'Forever' },
]

export const ordinal = (n) => {
  const num = Number(n)
  if (!Number.isInteger(num) || num < 1) return ''
  const s = ['th', 'st', 'nd', 'rd']
  const v = num % 100
  return num + (s[(v - 20) % 10] || s[v] || s[0])
}

function AnShell({ children, className = '' }) {
  const t = anniversaryThemeFor(cfg.theme)
  return (
    <section className={'sec bd-sec tp-sec ' + className} style={themeVars(t)}>
      <div className="tp-stars" aria-hidden="true">
        {['💗', '✨', '🌹', '✨', '💗', '💫', '✨'].map((s, i) => (
          <span key={i} style={{ left: (4 + i * 15) + '%', animationDelay: (i * 0.35) + 's' }}>{s}</span>
        ))}
      </div>
      {children}
    </section>
  )
}

const togetherDate = () => {
  if (!cfg.togetherSince) return null
  const d = new Date(cfg.togetherSince)
  return Number.isNaN(d.getTime()) ? null : d
}
const daysTogether = () => {
  const d = togetherDate()
  if (!d) return null
  const days = Math.floor((Date.now() - d.getTime()) / (24 * 3600 * 1000))
  return days >= 0 ? days : null
}

function AnWelcome({ onNext }) {
  const sender = cfg.creatorName || ''
  const years = ordinal(cfg.years)
  return (
    <AnShell className="bd-welcome">
      <div className="bd-cake-emoji" aria-hidden="true">💍</div>
      <h1 className="bd-title shimmer">Happy{years ? ` ${years}` : ''} Anniversary,<br />{cfg.name}! 💖</h1>
      {years && <p className="bd-age-badge">💍 {years} year{Number(cfg.years) === 1 ? '' : 's'} of us 💍</p>}
      <p className="bd-lead">
        {cfg.welcomeMessage || 'Every love story is beautiful, but ours is my favourite. Today we celebrate every laugh, every late-night talk, and every ordinary day you made magical.'}
      </p>
      {sender && <p className="bd-from">Forever yours, <b>{sender}</b> 🌹</p>}
      <button className="btn bd-big-btn" onClick={onNext}>Walk through our story 💗</button>
      <p className="sub" style={{ marginTop: '1rem' }}>Our days, our memories and a vow are waiting — one by one!</p>
    </AnShell>
  )
}

function useCountUp(target, dur = 1800) {
  const [value, setValue] = useState(0)
  const raf = useRef(null)
  useEffect(() => {
    if (target == null) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced) { setValue(target); return }
    const start = performance.now()
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur)
      const eased = 1 - Math.pow(1 - p, 3)
      setValue(Math.round(target * eased))
      if (p < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => { if (raf.current) cancelAnimationFrame(raf.current) }
  }, [target, dur])
  return value
}

function AnCounter() {
  const days = daysTogether()
  const shown = useCountUp(days)
  const since = togetherDate()
  const years = days != null ? Math.floor(days / 365.25) : null
  const hours = days != null ? days * 24 : null
  const minutes = days != null ? days * 24 * 60 : null
  return (
    <AnShell className="tp-counter-page">
      <h2>Every Day With You 💗</h2>
      <p className="sub">
        {since
          ? <>Since <b>{since.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</b>, my heart has been counting…</>
          : 'My heart has been counting every moment with you…'}
      </p>
      {days != null ? (
        <>
          <div className="tp-counter" role="status" aria-label={`${days.toLocaleString('en-IN')} days together`}>
            <b>{shown.toLocaleString('en-IN')}</b>
            <span>days of us 💖</span>
          </div>
          <div className="tp-counter-grid">
            {years > 0 && <div className="tp-counter-card glass"><b>{years}</b><small>year{years === 1 ? '' : 's'}</small></div>}
            <div className="tp-counter-card glass"><b>{hours.toLocaleString('en-IN')}</b><small>hours</small></div>
            <div className="tp-counter-card glass"><b>{minutes.toLocaleString('en-IN')}</b><small>minutes</small></div>
            <div className="tp-counter-card glass"><b>∞</b><small>more to go</small></div>
          </div>
          <p className="bd-wish-done">And I would relive every single one with you 🌹</p>
        </>
      ) : (
        <>
          <div className="tp-counter"><b>∞</b><span>days of us 💖</span></div>
          <p className="bd-wish-done">Some things are too beautiful to count 🌹</p>
        </>
      )}
    </AnShell>
  )
}

function AnMemories() {
  const [open, setOpen] = useState(null)
  const [revealed, setRevealed] = useState(() => new Set())
  const photos = cfg.photos.length ? cfg.photos : [{ src: '', caption: '', date: '', note: '' }]
  return (
    <AnShell>
      <h2>Our Memories 📸</h2>
      <p className="sub">Scratch each card — move your finger over it to reveal a moment from our story.</p>
      <div className="grid">
        {photos.map((p, i) => (
          <ScratchCard key={i} p={p} i={i}
            onReveal={(idx) => setRevealed((s) => new Set(s).add(idx))}
            onOpen={(photo, idx) => setOpen({ p: photo, i: idx })} />
        ))}
      </div>
      <RevealAllNote done={revealed.size} total={photos.length} />
      <AnimatePresence>
        {open && (
          <motion.div className="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div className="lb-card" initial={{ scale: .8, rotate: -3 }} animate={{ scale: 1, rotate: 0 }} onClick={(e) => e.stopPropagation()}>
              <div className="ph"><PhotoArt p={open.p} i={open.i} big /></div>
              <div className="cap">{captionFor(open.p, open.i)}</div>
              <button className="btn" style={{ marginTop: 10 }} onClick={() => setOpen(null)}>Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AnShell>
  )
}

function AnNotes() {
  const [open, setOpen] = useState(null)
  const notes = cfg.letters.length ? cfg.letters : DEFAULT_NOTES
  const icons = ['💌', '🌹', '💍', '🌙', '💗', '✨', '🕊️', '🌸', '💖', '🦋']
  return (
    <AnShell>
      <h2>Love Notes For You 💌</h2>
      <p className="sub">Tap a card to open a note written from my heart.</p>
      <div className="bd-wish-grid">
        {notes.map((w, i) => (
          <button key={i} type="button" className="bd-wish-card glass"
            style={{ '--r': (i % 2 ? 1.6 : -1.6) + 'deg' }}
            onClick={() => setOpen(w)}>
            <span className="bd-wish-icon" aria-hidden="true">{icons[i % icons.length]}</span>
            <b>{w.title}</b>
            <small>Tap to open</small>
          </button>
        ))}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div className="letter bd-letter" role="dialog" aria-label={open.title}
              initial={{ scaleY: 0, y: 80, opacity: 0 }} animate={{ scaleY: 1, y: 0, opacity: 1 }} exit={{ scaleY: 0, opacity: 0 }}
              transition={{ type: 'spring', damping: 18 }} onClick={(e) => e.stopPropagation()}>
              <button className="x" onClick={() => setOpen(null)} aria-label="Close note"><X size={16} /></button>
              <h3>{open.title}</h3><p>{open.body}</p>
              <p style={{ marginTop: '1.2rem', fontStyle: 'italic' }}>
                {cfg.creatorName ? `— ${cfg.creatorName}` : cfg.signOff} 🌹
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AnShell>
  )
}

function AnTimeline() {
  const milestones = (cfg.milestones && cfg.milestones.length ? cfg.milestones : DEFAULT_MILESTONES)
  const photos = cfg.photos.filter((p) => p.src)
  return (
    <AnShell>
      <h2>Our Story So Far 🕊️</h2>
      <p className="sub">Every chapter with you is my favourite.</p>
      <div className="tp-timeline">
        {milestones.map((m, i) => (
          <motion.div key={i} className={'tp-mile' + (i % 2 ? ' right' : ' left')}
            initial={{ opacity: 0, y: 26 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: .4 }} transition={{ delay: i * .08 }}>
            <span className="tp-mile-dot" aria-hidden="true">{i === milestones.length - 1 ? '💖' : '🌹'}</span>
            <div className="tp-mile-card glass">
              {photos[i] && <img src={photos[i].src} alt={photos[i].caption || m.title} />}
              <b>{m.title}</b>
              <p>{m.body}</p>
            </div>
          </motion.div>
        ))}
      </div>
      <p className="bd-wish-done">…and the best chapters are still to come ✨</p>
    </AnShell>
  )
}

function AnVow() {
  const [fill, setFill] = useState(0)
  const [bursts, setBursts] = useState(0)
  const holding = useRef(null)
  const full = fill >= 100
  const reasons = (cfg.reasons.length ? cfg.reasons : DEFAULT_QUALITIES).slice(0, 12)
  const shown = reasons.slice(0, Math.max(0, Math.ceil((fill / 100) * reasons.length)))

  const startHold = (e) => {
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    const from = fill
    const t0 = performance.now()
    const tick = () => {
      const next = Math.min(100, from + ((performance.now() - t0) / 1600) * 100)
      setFill(next)
      if (next >= 100) { setBursts((b) => b + 1); stopHold() }
    }
    tick()
    holding.current = setInterval(tick, 50)
  }
  const stopHold = () => { if (holding.current) clearInterval(holding.current); holding.current = null }
  useEffect(() => stopHold, [])

  return (
    <AnShell className="tp-vow-page">
      {full && <Confetti n={56} runKey={bursts} />}
      <h2>My Vow To You 💍</h2>
      <p className="sub" role="status" aria-live="polite">
        {full ? 'My heart is full — and so is my promise 💖' : 'Tap and hold the heart to fill it with my love…'}
      </p>
      <button type="button" className="tp-heart-btn" aria-label="Hold to fill the heart"
        aria-valuenow={Math.round(fill)} role="progressbar" aria-valuemin="0" aria-valuemax="100"
        onPointerDown={startHold} onPointerUp={stopHold}
        onPointerCancel={stopHold}
        onContextMenu={(e) => e.preventDefault()}>
        <svg className="tp-heart" viewBox="0 0 210 210" aria-hidden="true">
          <defs>
            <clipPath id="tpHeartClip">
              <path d="M105 195 C40 150 8 108 8 66 C8 30 34 8 62 8 C84 8 100 22 105 38 C110 22 126 8 148 8 C176 8 202 30 202 66 C202 108 170 150 105 195 Z" />
            </clipPath>
            <linearGradient id="tpHeartGrad" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0" stopColor="var(--bd-deep)" />
              <stop offset=".55" stopColor="var(--bd-a)" />
              <stop offset="1" stopColor="var(--bd-c)" />
            </linearGradient>
          </defs>
          <path d="M105 195 C40 150 8 108 8 66 C8 30 34 8 62 8 C84 8 100 22 105 38 C110 22 126 8 148 8 C176 8 202 30 202 66 C202 108 170 150 105 195 Z"
            fill="rgba(255,255,255,.7)" stroke="var(--bd-a)" strokeWidth="4" />
          <g clipPath="url(#tpHeartClip)">
            <rect x="0" y={210 - (fill / 100) * 210} width="210" height={(fill / 100) * 210}
              fill="url(#tpHeartGrad)" style={{ transition: 'y .18s ease-out, height .18s ease-out' }} />
          </g>
        </svg>
        <b>{Math.round(fill)}%</b>
      </button>
      <div className="tp-qualities" aria-live="polite">
        {shown.map((q, i) => (
          <motion.span key={i} className="tp-quality" initial={{ scale: .5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 12 }}>
            💗 {q}
          </motion.span>
        ))}
      </div>
      <AnimatePresence>
        {full && (
          <motion.p className="glass bd-gift-msg" initial={{ opacity: 0, y: 24, scale: .95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', damping: 15 }}>
            {cfg.vowMessage || `I promise to choose you, every day, in every lifetime. To laugh with you, stand by you, and love you more with every year. Happy anniversary, ${cfg.name}. 💍`}
          </motion.p>
        )}
      </AnimatePresence>
    </AnShell>
  )
}

function AnFinal({ onRestart }) {
  const sender = cfg.creatorName || ''
  const years = ordinal(cfg.years)
  return (
    <AnShell className="bd-final">
      <Confetti n={64} />
      <div className="tp-hearts-rain" aria-hidden="true">
        {['💗', '🌹', '💖', '✨', '💗', '🌸', '💖', '✨'].map((s, i) => (
          <span key={i} style={{ left: (5 + i * 13) + '%', animationDelay: (i * 0.55) + 's' }}>{s}</span>
        ))}
      </div>
      <div className="bd-cake-emoji" aria-hidden="true">🌹</div>
      <h2 className="bd-title shimmer">Happy{years ? ` ${years}` : ''} Anniversary,<br />{cfg.name}!</h2>
      <p className="bd-final-msg">{cfg.finalMessage}</p>
      <p className="bd-from">
        {sender ? <>Forever yours,<br /><b>{sender}</b> 💍</> : <>{cfg.signOff} 💍</>}
      </p>
      <div className="bd-btn-row">
        <button className="btn bd-big-btn" onClick={onRestart}>Relive our story ↺</button>
      </div>
      <div className="foot-gap" />
    </AnShell>
  )
}

export function AnniversaryScreen({ stepId, onNext, onRestart, onAdvance }) {
  switch (stepId) {
    case 'dilsafar': return (
      <AnShell>
        <h2>Walk Our Story, Hand In Hand 💗</h2>
        <p className="sub">A 3D journey through our chapters — fill the heart, stop by stop.</p>
        <Suspense fallback={<p className="sub">Our path is opening… 🌹</p>}>
          <AnniversaryGame onAdvance={onAdvance} />
        </Suspense>
      </AnShell>
    )
    case 'counter': return <AnCounter />
    case 'memories': return <AnMemories />
    case 'notes': return <AnNotes />
    case 'timeline': return <AnTimeline />
    case 'vow': return <AnVow />
    case 'final': return <AnFinal onRestart={onRestart} />
    default: return <AnWelcome onNext={onNext} />
  }
}

// ---------- dashboard card picture ----------
export function AnniversaryCardArt() {
  return (
    <svg className="type-art" viewBox="0 0 320 150" role="img"
      aria-label="Two golden rings, roses and hearts over a calendar"
      preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="anCardBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff0f5" />
          <stop offset=".55" stopColor="#ffd9e6" />
          <stop offset="1" stopColor="#e9dcff" />
        </linearGradient>
        <linearGradient id="anGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe9a8" />
          <stop offset=".5" stopColor="#e8b26a" />
          <stop offset="1" stopColor="#c98a2e" />
        </linearGradient>
      </defs>
      <rect width="320" height="150" fill="url(#anCardBg)" />
      {[[34, 30], [78, 16], [244, 22], [290, 40], [52, 96], [272, 100], [160, 14]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y + 7} c-6 -9 -20 -5 -20 4 c0 8 10 12 20 19 c10 -7 20 -11 20 -19 c0 -9 -14 -13 -20 -4z`}
          fill={i % 2 ? '#f9a8cb' : '#e7548f'} opacity=".75" transform={`scale(.62) translate(${x * .62} ${y * .62})`} />
      ))}
      {/* calendar */}
      <g>
        <rect x="30" y="52" width="72" height="68" rx="9" fill="#ffffff" />
        <rect x="30" y="52" width="72" height="20" rx="9" fill="#e7548f" />
        <rect x="30" y="63" width="72" height="9" fill="#e7548f" />
        {[46, 86].map((x) => <rect key={x} x={x} y="45" width="7" height="16" rx="3.5" fill="#7c2d4e" />)}
        {[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => (
          <circle key={r + '-' + c} cx={44 + c * 15} cy={86 + r * 13} r="3.4"
            fill={r === 1 && c === 2 ? '#e7548f' : '#f3c6dc'} />
        )))}
        <path d="M74 92 c-2.4 -3.6 -8 -2 -8 1.6 c0 3.2 4 4.8 8 7.6 c4 -2.8 8 -4.4 8 -7.6 c0 -3.6 -5.6 -5.2 -8 -1.6z" fill="#dc2626" />
      </g>
      {/* interlocked rings */}
      <g fill="none" stroke="url(#anGold)" strokeWidth="9">
        <circle cx="148" cy="88" r="34" />
        <circle cx="196" cy="88" r="34" />
      </g>
      <g>
        <polygon points="148,38 136,54 160,54" fill="#bfe9ff" stroke="#ffffff" strokeWidth="2" />
        <polygon points="148,38 142,54 154,54" fill="#e6f7ff" />
        <path d="M148 26 v-8 M132 32 l-6 -6 M164 32 l6 -6" stroke="#e8b26a" strokeWidth="3" strokeLinecap="round" />
      </g>
      {/* roses */}
      {[{ x: 262, y: 104 }, { x: 288, y: 82 }].map((r, i) => (
        <g key={i}>
          <path d={`M${r.x} ${r.y + 14} q4 16 -2 28`} stroke="#2f7d4f" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx={r.x + 10} cy={r.y + 30} rx="11" ry="5.5" fill="#3da35d" transform={`rotate(-28 ${r.x + 10} ${r.y + 30})`} />
          <circle cx={r.x} cy={r.y} r="16" fill="#dc2626" />
          <path d={`M${r.x - 10} ${r.y - 4} a10 10 0 0 1 20 0 a7 7 0 0 1 -14 3 a4.5 4.5 0 0 0 8 -1`}
            fill="none" stroke="#991b1b" strokeWidth="3" strokeLinecap="round" />
          <circle cx={r.x - 5} cy={r.y - 7} r="4" fill="#fca5a5" opacity=".8" />
        </g>
      ))}
      <ellipse cx="172" cy="140" rx="105" ry="8" fill="#ffffff" opacity=".8" />
    </svg>
  )
}

// ---------- creator ----------
const SPEC = {
  type: 'anniversary', emoji: '💍', Art: AnniversaryCardArt,
  title: 'Create an Anniversary Link 💍',
  intro: 'Celebrate your years together — a days-together counter, scratch memories, love notes, your story timeline and a vow hidden inside a heart. Then send the short link!',
  themes: ANNIVERSARY_THEMES, themeLabel: 'Anniversary theme 🎨',
  defaultMusic: 'piano', defaultSignOff: 'Forever yours.',
  nameLabel: "Your partner's name", namePlaceholder: 'For example: Priya',
  nameError: "Please enter your partner's name.",
  senderSmall: 'Shown as "Forever yours, …" in the surprise.',
  extraFields: [
    { key: 'years', label: 'Anniversary years (optional)', type: 'number', min: 1, max: 80,
      placeholder: 'e.g. 5', small: 'Shown as "Happy 5th Anniversary".',
      error: 'Please enter valid anniversary years (1–80), or leave it empty.' },
    { key: 'togetherSince', label: 'Together since (optional)', type: 'date',
      small: 'Powers the animated days-together counter.' },
  ],
  keySmall: 'This key is only for your partner — without it, the surprise will not open.',
  hintPlaceholder: 'For example: the date we met, like 1402',
  welcomePlaceholder: 'Every love story is beautiful, but ours is my favourite…',
  welcomeSmall: 'Shown on the first page. Leave empty for our sweet default.',
  photosSmall: 'Your favourite moments together work best. No photos? Pretty cards will open instead.',
  cardsLabel: 'Love notes — tap-to-open cards 💌',
  addCardLabel: 'Add another love note', cardsError: 'Please keep at least one love note.',
  newCardTitle: 'One more note 💗',
  defaultCards: DEFAULT_NOTES,
  cards2Key: 'milestones', cards2Label: 'Our story timeline — milestones 🕊️',
  addCard2Label: 'Add another milestone', defaultCards2: DEFAULT_MILESTONES,
  qualitiesLabel: 'Reasons I love you — one per line',
  qualitiesSmall: 'These appear one by one as the heart fills up on the vow page. Up to 12.',
  defaultQualities: DEFAULT_QUALITIES,
  specialKey: 'vowMessage', specialLabel: 'Your vow 💍',
  specialPlaceholder: 'I promise to choose you, every day, in every lifetime…',
  specialSmall: 'Revealed when the heart on the vow page is completely full.',
  defaultFinal: 'Another year with you, and my heart is fuller than ever.\n\nThank you for every laugh, every late-night talk and every ordinary day you made magical. Happy anniversary, my love — here is to forever.',
  preview: (name, photos, cards, qualities) => (
    <>An anniversary surprise is ready for <b>{name || 'your partner'}</b> — {photos} photo
      {photos === 1 ? '' : 's'}, {cards} love notes, {qualities} reasons, a story timeline
      and a vow inside a heart. 💍</>
  ),
  generateLabel: 'Generate Anniversary Link 💍',
  resultTitle: 'Your anniversary link is ready! 🎉',
  waText: (name, link) => `Happy Anniversary${name ? ', ' + name : ''}! 💖 I made a little surprise for you 🌹\n${link}\nYou will find the hint at the gate… 😉`,
  quiz: {
    label: '3D Dil Wala Safar questions 💗', max: 8,
    small: 'One question at every stop of the 3D journey (they follow your milestones above). Right answer fills a piece of the heart; wrong answer shows your hint line. Ready-made questions are included — make them yours!',
    defaults: ANNIVERSARY_QUIZ_DEFAULTS, extraKey: 'hint',
    extraLabel: 'Hint line if they get it wrong 🥺', extraPlaceholder: 'Remember… that rainy day? 🥺',
  },
  foot: '💍 Rings · 🌹 Roses · 💌 Love notes · 💖 Forever',
}

export function AnniversaryCreator(props) {
  return <TypeCreator spec={SPEC} {...props} />
}
