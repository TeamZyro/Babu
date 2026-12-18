// Friendship Link type: creator (shared TypeCreator) + recipient journey.
// Design: { type:'friendship', name, creatorName, password, hint, signOff,
//   sinceDate, theme, welcomeMessage, promiseMessage, photos[],
//   letters[] (memories / inside jokes), reasons[] (qualities),
//   music, musicFile, musicName, finalMessage }
import { Suspense, lazy, useEffect, useRef, useState } from 'react'
const FriendshipGame = lazy(() => import('./games3d').then((m) => ({ default: m.FriendshipGame })))
import { FRIENDSHIP_QUIZ_DEFAULTS } from './quiz'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import cfg from './config'
import { Confetti } from './birthday'
import { ScratchCard, PhotoArt, RevealAllNote, captionFor } from './scratch'
import { TypeCreator, themeVars } from './typecreator'

export const FRIENDSHIP_THEMES = [
  { id: 'sunny-yellow', label: '☀️ Sunny Yellow', desc: 'Warm sunshine and big smiles',
    a: '#f59e0b', b: '#fde68a', c: '#fb7185', deep: '#92400e', soft: '#fffbeb' },
  { id: 'mint-fresh', label: '🌿 Mint Fresh', desc: 'Cool mint with a fresh sparkle',
    a: '#10b981', b: '#a7f3d0', c: '#38bdf8', deep: '#065f46', soft: '#ecfdf5' },
  { id: 'sky-blue', label: '🩵 Sky Blue', desc: 'Open skies, endless talks',
    a: '#0284c7', b: '#bae6fd', c: '#fbbf24', deep: '#0c4a6e', soft: '#f0f9ff' },
  { id: 'coral-fun', label: '🪸 Coral Fun', desc: 'Playful coral party energy',
    a: '#f43f5e', b: '#fecdd3', c: '#fb923c', deep: '#881337', soft: '#fff1f2' },
]
export const friendshipThemeFor = (id) =>
  FRIENDSHIP_THEMES.find((t) => t.id === id) || FRIENDSHIP_THEMES[0]

const DEFAULT_CARDS = [
  { title: 'Remember that day? 😂', body: 'The day we laughed so hard that people turned around to look at us.\n\nI still think about it and smile in the middle of nowhere. That is your superpower.' },
  { title: 'Our secret language 🤫', body: 'One look across the room and we both know exactly what the other is thinking.\n\nNo one else will ever decode it. That is what best friends are for.' },
  { title: 'Thank you, always 💛', body: 'For the late-night talks, the random plans, the honest advice and for showing up — every single time.\n\nLife is simply better with you in it.' },
]
const DEFAULT_QUALITIES = [
  'Always picks up my call', 'Laughs at my worst jokes', 'Knows all my secrets',
  'Shares the last bite', 'Hypes me up like nobody else', 'Partner in every plan',
  'Honest, even when it is hard', 'My favourite human',
]

export const FRIENDSHIP_STEPS = [
  { id: 'welcome', label: 'Welcome' },
  { id: 'memories', label: 'Memory Lane' },
  { id: 'jokes', label: 'Inside Jokes' },
  { id: 'dosttest', label: '3D Dost Test' },
  { id: 'meter', label: 'Friendship Meter' },
  { id: 'certificate', label: 'Certificate' },
  { id: 'highfive', label: 'High-Five' },
  { id: 'final', label: 'Forever Friends' },
]

function FrShell({ children, className = '' }) {
  const t = friendshipThemeFor(cfg.theme)
  return (
    <section className={'sec bd-sec tp-sec ' + className} style={themeVars(t)}>
      <div className="tp-stars" aria-hidden="true">
        {['⭐', '✨', '🌟', '✨', '⭐', '💫', '✨'].map((s, i) => (
          <span key={i} style={{ left: (4 + i * 15) + '%', animationDelay: (i * 0.35) + 's' }}>{s}</span>
        ))}
      </div>
      {children}
    </section>
  )
}

const sinceText = () => {
  if (!cfg.sinceDate) return ''
  const d = new Date(cfg.sinceDate)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
}
const yearsOfFriendship = () => {
  if (!cfg.sinceDate) return null
  const then = new Date(cfg.sinceDate).getTime()
  if (Number.isNaN(then)) return null
  const years = (Date.now() - then) / (365.25 * 24 * 3600 * 1000)
  return years >= 0 ? years : null
}

function FrWelcome({ onNext }) {
  const sender = cfg.creatorName || ''
  const years = yearsOfFriendship()
  return (
    <FrShell className="bd-welcome">
      <Confetti n={34} />
      <div className="bd-cake-emoji" aria-hidden="true">🤝</div>
      <h1 className="bd-title shimmer">For My Favourite<br />Human, {cfg.name}! ⭐</h1>
      {years !== null && years >= 1 && (
        <p className="bd-age-badge">🌟 {Math.floor(years)}+ years of us 🌟</p>
      )}
      <p className="bd-lead">
        {cfg.welcomeMessage || 'Some people come into your life and quietly become family. You are that person — my partner in crime, my 2 AM call, my favourite story to tell.'}
      </p>
      {sender && <p className="bd-from">From your partner in crime, <b>{sender}</b> 💛</p>}
      <button className="btn bd-big-btn" onClick={onNext}>Start the fun 🎉</button>
      <p className="sub" style={{ marginTop: '1rem' }}>Memories, inside jokes and a little game are waiting — one by one!</p>
    </FrShell>
  )
}

function FrMemories() {
  const [open, setOpen] = useState(null)
  const [revealed, setRevealed] = useState(() => new Set())
  const photos = cfg.photos.length ? cfg.photos : [{ src: '', caption: '', date: '', note: '' }]
  return (
    <FrShell>
      <h2>Memory Lane 📸</h2>
      <p className="sub">Scratch each card — move your finger over it to reveal a moment we will never forget.</p>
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
    </FrShell>
  )
}

function FrJokes() {
  const [open, setOpen] = useState(null)
  const cards = cfg.letters.length ? cfg.letters : DEFAULT_CARDS
  const icons = ['😂', '🤫', '💛', '🎭', '🍕', '🚀', '🎧', '🌈', '⭐', '🫶']
  return (
    <FrShell>
      <h2>Inside Jokes & Memories 😂</h2>
      <p className="sub">Tap a card — only we will understand these.</p>
      <div className="bd-wish-grid">
        {cards.map((w, i) => (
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
              <button className="x" onClick={() => setOpen(null)} aria-label="Close card"><X size={16} /></button>
              <h3>{open.title}</h3><p>{open.body}</p>
              <p style={{ marginTop: '1.2rem', fontStyle: 'italic' }}>
                {cfg.creatorName ? `— ${cfg.creatorName}` : cfg.signOff} ⭐
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </FrShell>
  )
}

const METER_LABELS = [
  [0, 'Tap the button to measure our friendship! 👇'],
  [15, 'Warming up… like our first hello 👋'],
  [35, 'Good friends level unlocked 😊'],
  [55, 'Partners in crime loading… 😎'],
  [75, 'Almost legendary — keep tapping! 🔥'],
  [92, 'So close to maximum bestie energy! ⚡'],
  [100, '100% — LEGENDARY BEST FRIENDS! 🏆'],
]

function FrMeter() {
  const [value, setValue] = useState(0)
  const [bursts, setBursts] = useState(0)
  const holding = useRef(null)
  const full = value >= 100
  const label = [...METER_LABELS].reverse().find(([min]) => value >= min)?.[1]
  const qualities = (cfg.reasons.length ? cfg.reasons : DEFAULT_QUALITIES).slice(0, 12)
  const shown = qualities.slice(0, Math.max(0, Math.ceil((value / 100) * qualities.length)))

  const startHold = (e) => {
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    const from = value
    const t0 = performance.now()
    const tick = () => {
      const next = Math.min(100, from + ((performance.now() - t0) / 1600) * 100)
      setValue(next)
      if (next >= 100) { setBursts((b) => b + 1); stopHold() }
    }
    tick()
    holding.current = setInterval(tick, 50)
  }
  const stopHold = () => { if (holding.current) clearInterval(holding.current); holding.current = null }
  useEffect(() => stopHold, [])

  return (
    <FrShell className="tp-meter-page">
      {full && <Confetti n={60} runKey={bursts} />}
      <h2>The Friendship Meter 💛</h2>
      <p className="sub" role="status" aria-live="polite">{label}</p>
      <div className="tp-meter" role="progressbar" aria-valuenow={Math.round(value)}
        aria-valuemin="0" aria-valuemax="100" aria-label="Friendship meter">
        <div className="tp-meter-fill" style={{ width: value + '%' }}>
          <span className="tp-meter-heart" aria-hidden="true">💛</span>
        </div>
        <b className="tp-meter-num">{Math.round(value)}%</b>
      </div>
      <div className="tp-qualities" aria-live="polite">
        {shown.map((q, i) => (
          <motion.span key={i} className="tp-quality" initial={{ scale: .5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 12 }}>
            ⭐ {q}
          </motion.span>
        ))}
      </div>
      {!full ? (
        <button type="button" className="btn bd-big-btn tp-meter-btn"
          onPointerDown={startHold} onPointerUp={stopHold}
          onPointerCancel={stopHold}
          onContextMenu={(e) => e.preventDefault()}>
          Tap & hold to fill 💛
        </button>
      ) : (
        <div className="bd-btn-row">
          <p className="bd-wish-done">Officially off the charts, {cfg.name}! 🏆</p>
          <button type="button" className="btn btn-ghost" onClick={() => setValue(0)}>Measure again ↺</button>
        </div>
      )}
    </FrShell>
  )
}

function FrCertificate() {
  const sender = cfg.creatorName || 'Your best friend'
  let dost = null
  try { dost = JSON.parse(sessionStorage.getItem('babu-dost-score') || 'null') } catch { /* ignore */ }
  const since = sinceText()
  return (
    <FrShell>
      <h2>Official Certificate 🏅</h2>
      <p className="sub">This one is serious business. Frame it.</p>
      <motion.div className="tp-cert" initial={{ rotate: -2, scale: .94, opacity: 0 }}
        animate={{ rotate: 0, scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 15 }}>
        <div className="tp-cert-inner">
          <div className="tp-cert-seal" aria-hidden="true">🏅</div>
          <p className="tp-cert-kicker">CERTIFICATE OF BEST FRIENDSHIP</p>
          <p className="tp-cert-line">This is to proudly certify that</p>
          {dost?.title && <p className="bd-age-badge">🏆 Dost Test: {dost.title} ({dost.score}/{dost.total})</p>}
          <h3 className="tp-cert-name">{cfg.name}</h3>
          <p className="tp-cert-line">
            is officially the Best Friend of <b>{sender}</b>
            {since ? <><br />since <b>{since}</b></> : null}
          </p>
          <p className="tp-cert-promise">
            {cfg.promiseMessage || 'I promise to always answer your calls, share my snacks, laugh at your worst jokes, and stand by you — in every plan, every problem and every celebration. Forever.'}
          </p>
          <div className="tp-cert-foot">
            <span>Signed,<br /><b>{sender}</b> ✍️</span>
            <span className="tp-cert-stamp" aria-hidden="true">⭐ SEALED<br />WITH FUN ⭐</span>
          </div>
        </div>
      </motion.div>
    </FrShell>
  )
}

function FrHighFive() {
  const [count, setCount] = useState(0)
  const [slap, setSlap] = useState(0)
  const lines = [
    'Tap for a high-five! 🙌',
    'Nice one! Again! 😄',
    'That echoed across the city! 🔊',
    'Legendary high-five energy! ⚡',
    'Okay, now my hand is tingling 😂',
    'Best. Team. Ever. 🏆',
  ]
  const line = lines[Math.min(count, lines.length - 1)]
  const doSlap = () => { setCount((c) => c + 1); setSlap((s) => s + 1) }
  return (
    <FrShell className="tp-highfive-page">
      {count > 0 && count % 5 === 0 && <Confetti n={44} runKey={slap} />}
      <h2>High-Five Time 🙌</h2>
      <p className="sub" role="status" aria-live="polite">{line}</p>
      <button type="button" className="tp-highfive" onClick={doSlap}
        aria-label="Give a high-five">
        <motion.span key={slap} className="tp-hands"
          initial={{ scale: 1.25, rotate: -6 }} animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', damping: 9 }}>
          <span className="tp-hand tp-hand-l" aria-hidden="true">🖐️</span>
          <span className="tp-spark" aria-hidden="true">{count > 0 ? '💥' : '✨'}</span>
          <span className="tp-hand tp-hand-r" aria-hidden="true">🖐️</span>
        </motion.span>
      </button>
      <p className="bd-pop-count">{count} high-five{count === 1 ? '' : 's'} and counting!</p>
    </FrShell>
  )
}

function FrFinal({ onRestart }) {
  const sender = cfg.creatorName || ''
  return (
    <FrShell className="bd-final">
      <Confetti n={66} />
      <div className="bd-cake-emoji" aria-hidden="true">⭐</div>
      <h2 className="bd-title shimmer">Forever Friends,<br />{cfg.name}!</h2>
      <p className="bd-final-msg">{cfg.finalMessage}</p>
      <p className="bd-from">
        {sender ? <>Your partner in crime,<br /><b>{sender}</b> 💛</> : <>{cfg.signOff} 💛</>}
      </p>
      <div className="bd-btn-row">
        <button className="btn bd-big-btn" onClick={onRestart}>Relive it again ↺</button>
      </div>
      <div className="foot-gap" />
    </FrShell>
  )
}

export function FriendshipScreen({ stepId, onNext, onRestart, onAdvance }) {
  switch (stepId) {
    case 'memories': return <FrMemories />
    case 'jokes': return <FrJokes />
    case 'dosttest': return (
      <FrShell>
        <h2>How Well Do You Know Me? 🤝</h2>
        <p className="sub">A 3D quiz in the park — your title will be printed on your certificate!</p>
        <Suspense fallback={<p className="sub">The park is opening… 🌳</p>}>
          <FriendshipGame onAdvance={onAdvance} />
        </Suspense>
      </FrShell>
    )
    case 'meter': return <FrMeter />
    case 'certificate': return <FrCertificate />
    case 'highfive': return <FrHighFive />
    case 'final': return <FrFinal onRestart={onRestart} />
    default: return <FrWelcome onNext={onNext} />
  }
}

// ---------- dashboard card picture ----------
export function FriendshipCardArt() {
  return (
    <svg className="type-art" viewBox="0 0 320 150" role="img"
      aria-label="Two friends high-fiving under stars with a friendship band"
      preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="frCardBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff7d6" />
          <stop offset=".55" stopColor="#d9f7e3" />
          <stop offset="1" stopColor="#cfe9ff" />
        </linearGradient>
      </defs>
      <rect width="320" height="150" fill="url(#frCardBg)" />
      {[[30, 26], [70, 14], [120, 30], [200, 18], [250, 34], [292, 20], [160, 12], [96, 48], [228, 52]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y - 8} L${x + 2.4} ${y - 2.4} L${x + 8} ${y} L${x + 2.4} ${y + 2.4} L${x} ${y + 8} L${x - 2.4} ${y + 2.4} L${x - 8} ${y} L${x - 2.4} ${y - 2.4} Z`}
          fill={i % 2 ? '#fbbf24' : '#34d399'} opacity=".9" />
      ))}
      <ellipse cx="160" cy="142" rx="130" ry="10" fill="#ffffff" opacity=".75" />
      {/* friend left */}
      <g>
        <circle cx="112" cy="66" r="17" fill="#f2c9a4" />
        <path d="M95 64 a17 17 0 0 1 34 0 l0 -6 a17 13 0 0 0 -34 0 z" fill="#2b2118" />
        <path d="M94 118 v-26 a18 15 0 0 1 36 0 v26 z" fill="#f59e0b" />
        <rect x="98" y="118" width="11" height="24" rx="5" fill="#334155" />
        <rect x="115" y="118" width="11" height="24" rx="5" fill="#334155" />
        <path d="M128 84 q16 -16 24 -30" stroke="#f59e0b" strokeWidth="11" strokeLinecap="round" fill="none" />
        <circle cx="154" cy="50" r="8" fill="#f2c9a4" />
        <circle cx="106" cy="66" r="2.2" fill="#2b2118" /><circle cx="118" cy="66" r="2.2" fill="#2b2118" />
        <path d="M106 74 q6 5 12 0" stroke="#2b2118" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </g>
      {/* friend right */}
      <g>
        <circle cx="208" cy="66" r="17" fill="#c98d5e" />
        <path d="M191 70 a17 18 0 0 1 34 0 v22 a8 6 0 0 1 -16 0 v-14 h-18 z" fill="#4a2c14" />
        <path d="M190 118 v-26 a18 15 0 0 1 36 0 v26 z" fill="#10b981" />
        <rect x="194" y="118" width="11" height="24" rx="5" fill="#1d2a52" />
        <rect x="211" y="118" width="11" height="24" rx="5" fill="#1d2a52" />
        <path d="M192 84 q-16 -16 -24 -30" stroke="#10b981" strokeWidth="11" strokeLinecap="round" fill="none" />
        <circle cx="166" cy="50" r="8" fill="#c98d5e" />
        <circle cx="202" cy="66" r="2.2" fill="#2b2118" /><circle cx="214" cy="66" r="2.2" fill="#2b2118" />
        <path d="M202 74 q6 5 12 0" stroke="#2b2118" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </g>
      {/* high-five spark */}
      <g stroke="#f59e0b" strokeWidth="3.4" strokeLinecap="round">
        <path d="M160 22 v-10" /><path d="M140 30 l-8 -8" /><path d="M180 30 l8 -8" />
        <path d="M134 48 h-11" /><path d="M186 48 h11" />
      </g>
      {/* friendship band */}
      <g>
        <rect x="118" y="128" width="84" height="13" rx="6.5" fill="#f43f5e" />
        {['#fbbf24', '#38bdf8', '#34d399', '#a78bfa', '#fb923c', '#fbbf24'].map((c, i) => (
          <rect key={i} x={126 + i * 13} y="128" width="7" height="13" fill={c} opacity=".9" />
        ))}
        <text x="160" y="138.5" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#ffffff">BEST FRIENDS</text>
      </g>
    </svg>
  )
}

// ---------- creator ----------
const SPEC = {
  type: 'friendship', emoji: '🤝', Art: FriendshipCardArt,
  title: 'Create a Friendship Link 🤝',
  intro: 'Make a fun surprise for your best friend — memory lane photos, inside jokes, a friendship meter game, an official certificate and a high-five. Then send the short link!',
  themes: FRIENDSHIP_THEMES, themeLabel: 'Friendship theme 🎨',
  defaultMusic: 'lofi', defaultSignOff: 'Your partner in crime.',
  nameLabel: "Your friend's name", namePlaceholder: 'For example: Rohan',
  nameError: "Please enter your friend's name.",
  senderSmall: 'Shown as "From your partner in crime, …" in the surprise.',
  extraFields: [{
    key: 'sinceDate', label: 'Friends since (optional)', type: 'date',
    small: 'Shown on the certificate and welcome page.',
  }],
  keySmall: 'This key is only for your friend — without it, the surprise will not open.',
  hintPlaceholder: 'For example: the year we met, like 2019',
  welcomePlaceholder: 'Some people quietly become family…',
  welcomeSmall: 'Shown on the first page. Leave empty for our sweet default.',
  photosSmall: 'Your funniest moments together work best. No photos? Pretty cards will open instead.',
  cardsLabel: 'Memories & inside jokes — tap-to-open cards 😂',
  addCardLabel: 'Add another memory', cardsError: 'Please keep at least one memory or inside-joke card.',
  newCardTitle: 'One more memory ⭐',
  defaultCards: DEFAULT_CARDS,
  qualitiesLabel: 'Wonderful things about your friend — one per line',
  qualitiesSmall: 'These appear one by one as the Friendship Meter fills up. Up to 12.',
  defaultQualities: DEFAULT_QUALITIES,
  specialKey: 'promiseMessage', specialLabel: 'Friendship promise 🏅',
  specialPlaceholder: 'I promise to always answer your calls, share my snacks…',
  specialSmall: 'Printed on the official Best Friendship certificate.',
  defaultFinal: 'Friends come and go, but you — you are stuck with me forever.\n\nThank you for every laugh, every plan and every time you showed up. Here is to us, always.',
  preview: (name, photos, cards, qualities) => (
    <>A friendship surprise is ready for <b>{name || 'your best friend'}</b> — {photos} photo
      {photos === 1 ? '' : 's'}, {cards} memory cards, {qualities} meter surprises,
      a certificate and a high-five. 🤝</>
  ),
  generateLabel: 'Generate Friendship Link 🤝',
  resultTitle: 'Your friendship link is ready! 🎉',
  waText: (name, link) => `Hey${name ? ' ' + name : ''}! 🤝 I made a little surprise for my favourite human ⭐\n${link}\nYou will find the hint at the gate… 😉`,
  quiz: {
    label: '3D Dost Test questions 🤝', max: 8,
    small: 'Your friend answers these in the 3D park game. Right answer = high-five, wrong answer = funny punishment. Leave the ready-made ones or write your own — correct answer first, then two funny wrong ones.',
    defaults: FRIENDSHIP_QUIZ_DEFAULTS, extraKey: 'punishment',
    extraLabel: 'Funny punishment if wrong 😂', extraPlaceholder: 'Punishment: one chai is on you ☕',
  },
  foot: '🤝 High-fives · 😂 Inside jokes · 🏅 Certificate · ⭐ Forever friends',
}

export function FriendshipCreator(props) {
  return <TypeCreator spec={SPEC} {...props} />
}
