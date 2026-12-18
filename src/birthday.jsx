// Birthday Surprise link type: creator form + recipient journey.
// Design shape (content.design / Mongo design):
//   { type:'birthday', name, creatorName, password, hint, signOff,
//     age, birthdayDate, theme, welcomeMessage, giftMessage,
//     photos[], letters[] (wishes), reasons[] (qualities),
//     music, musicFile, musicName, finalMessage }
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
const BirthdayGame = lazy(() => import('./games3d').then((m) => ({ default: m.BirthdayGame })))
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft, Cake, Check, Copy, Gift as GiftIcon, Heart, ImagePlus,
  Link2, PartyPopper, Plus, Sparkles, Trash2, X,
} from 'lucide-react'
import cfg from './config'
import { apiUrl, shareLink } from './routing'
import { Floaters } from './components'
import { Fliers, Starfield } from './decor'
import { ScratchCard, PhotoArt, RevealAllNote, captionFor } from './scratch'
import { MUSIC_PRESETS, startMusic, startUploadMusic, stopMusic } from './automusic'
import { AccountBar, saveDraft, logActivity } from './account'
import { compressPhoto, MAX_PHOTOS, MAX_MUSIC_BYTES } from './creator'

export const BIRTHDAY_THEMES = [
  { id: 'pink-gold', label: '🌸 Pink & Gold', desc: 'Soft pink with golden sparkle',
    a: '#ff5c93', b: '#ffb3d3', c: '#ffd166', deep: '#8a2458', soft: '#fff0f6' },
  { id: 'purple-party', label: '💜 Purple Party', desc: 'Royal purple party lights',
    a: '#8b5cf6', b: '#d8b4fe', c: '#ff7ac6', deep: '#4c1d95', soft: '#f5f0ff' },
  { id: 'blue-sky', label: '🩵 Blue Sky', desc: 'Fresh sky blue and sunshine',
    a: '#0ea5e9', b: '#7dd3fc', c: '#fde68a', deep: '#075985', soft: '#eff9ff' },
  { id: 'rainbow', label: '🌈 Rainbow', desc: 'Every colour of the party',
    a: '#f43f5e', b: '#f59e0b', c: '#22c55e', deep: '#7c2d12', soft: '#fff7ed' },
]
export const themeFor = (id) => BIRTHDAY_THEMES.find((t) => t.id === id) || BIRTHDAY_THEMES[0]
const themeVars = (t) => ({
  '--bd-a': t.a, '--bd-b': t.b, '--bd-c': t.c, '--bd-deep': t.deep, '--bd-soft': t.soft,
})

const DEFAULT_WISHES = [
  { title: 'A wish for your year ✨', body: 'May this year bring you everything you quietly wished for — and a few beautiful surprises you never saw coming.\n\nKeep smiling, keep shining. The world is brighter with you in it.' },
  { title: 'Thank you for being you 💖', body: 'Thank you for your laugh, your kindness, and all the little moments that make ordinary days feel special.\n\nToday we celebrate the day someone wonderful arrived.' },
  { title: 'One more thing… 🎈', body: 'You deserve cake, confetti, loud happy songs and people who love you all around.\n\nHappy Birthday! Now go make a wish — a big one.' },
]
const DEFAULT_QUALITIES = [
  'Your smile lights up the room', 'You make everyone laugh', 'Kindest heart ever',
  'Always there for your people', 'Full of wonderful ideas', 'You make days brighter',
  'Brave, sweet and strong', 'Simply one of a kind',
]

// ---------- shared party decorations ----------
const CONFETTI_COLORS = ['#ff5c93', '#ffd166', '#7dd3fc', '#a78bfa', '#4ade80', '#fb923c']
export function Confetti({ n = 42, runKey = 0 }) {
  const pieces = useMemo(() => Array.from({ length: n }, (_, i) => {
    const r = (seed) => {
      const x = Math.sin(seed * 999 + runKey * 131) * 10000
      return x - Math.floor(x)
    }
    return {
      left: r(i + 1) * 100, delay: r(i + 50) * 0.9, dur: 2.6 + r(i + 90) * 2.2,
      w: 6 + r(i + 130) * 7, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      round: i % 3 === 0, drift: (r(i + 170) - 0.5) * 160,
    }
  }), [n, runKey])
  return (
    <div className="bd-confetti" aria-hidden="true" key={runKey}>
      {pieces.map((p, i) => (
        <i key={i} style={{
          left: p.left + '%', width: p.w, height: p.round ? p.w : p.w * 0.45,
          background: p.color, borderRadius: p.round ? '50%' : 2,
          animationDelay: p.delay + 's', animationDuration: p.dur + 's',
          '--drift': p.drift + 'px',
        }} />
      ))}
    </div>
  )
}

const BALLOON_COLORS = ['#ff5c93', '#ffb020', '#38bdf8', '#a78bfa', '#34d399', '#fb7185']
export function PartyBalloons({ n = 7 }) {
  const items = useMemo(() => Array.from({ length: n }, (_, i) => ({
    left: [1, 9, 84, 92, 4, 88, 14][i % 7],
    delay: -(i * 1.7), dur: 5.5 + (i % 3), size: 44 + (i % 3) * 14,
    color: BALLOON_COLORS[i % BALLOON_COLORS.length],
  })), [n])
  return (
    <div className="bd-balloons" aria-hidden="true">
      {items.map((b, i) => (
        <span key={i} className="bd-balloon-float"
          style={{ left: b.left + '%', animationDelay: b.delay + 's', animationDuration: b.dur + 's' }}>
          <i style={{ width: b.size, height: b.size * 1.18, background:
            `radial-gradient(circle at 32% 28%, #ffffffcc, transparent 42%), ${b.color}` }} />
          <em />
        </span>
      ))}
    </div>
  )
}

function Bunting() {
  const flags = ['#ff5c93', '#ffd166', '#38bdf8', '#a78bfa', '#34d399', '#fb923c']
  return (
    <svg className="bd-bunting" viewBox="0 0 360 44" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 4 Q180 40 360 4" fill="none" stroke="#b08968" strokeWidth="2" />
      {Array.from({ length: 12 }, (_, i) => {
        const x = 8 + i * 30
        const y = 8 + Math.sin((i / 11) * Math.PI) * 14
        return <polygon key={i} points={`${x},${y} ${x + 22},${y + 2} ${x + 11},${y + 26}`}
          fill={flags[i % flags.length]} opacity=".92" />
      })}
    </svg>
  )
}

// ---------- recipient journey screens ----------
export const BIRTHDAY_STEPS = [
  { id: 'welcome', label: 'Welcome' },
  { id: 'cake', label: 'Cake' },
  { id: 'cakecatch', label: '3D Cake Catch' },
  { id: 'memories', label: 'Memories' },
  { id: 'wishes', label: 'Wishes' },
  { id: 'gift', label: 'Gift' },
  { id: 'balloons', label: 'Balloons' },
  { id: 'final', label: 'Celebrate' },
]

function BdShell({ children, className = '' }) {
  const t = themeFor(cfg.theme)
  return (
    <section className={'sec bd-sec ' + className} style={themeVars(t)}>
      <Bunting />
      {children}
    </section>
  )
}

function BdWelcome({ onNext }) {
  const sender = cfg.creatorName || ''
  return (
    <BdShell className="bd-welcome">
      <PartyBalloons n={7} />
      <Confetti n={36} />
      <div className="bd-cake-emoji" aria-hidden="true">🎂</div>
      <h1 className="bd-title shimmer">Happy Birthday,<br />{cfg.name}! 🎉</h1>
      {cfg.age ? <p className="bd-age-badge">✨ Turning {cfg.age} today ✨</p> : null}
      <p className="bd-lead">
        {cfg.welcomeMessage || 'Today is all about you — your smile, your laugh, and every wonderful thing you bring into our lives.'}
      </p>
      {sender && <p className="bd-from">With lots of love, from <b>{sender}</b> 💖</p>}
      <button className="btn bd-big-btn" onClick={onNext}>Start the party 🎈</button>
      <p className="sub" style={{ marginTop: '1rem' }}>Cake, photos, wishes and surprises are waiting — one by one!</p>
    </BdShell>
  )
}

function CakeArt({ candles, lit, age }) {
  const t = themeFor(cfg.theme)
  return (
    <div className="bd-cake" role="img" aria-label="A birthday cake with candles">
      {age ? <div className="bd-cake-topper">{age}</div> : null}
      <div className="bd-candles">
        {Array.from({ length: candles }, (_, i) => (
          <span key={i} className={'bd-candle' + (lit ? ' lit' : ' out')}
            style={{ '--i': i, background: `repeating-linear-gradient(45deg, ${BALLOON_COLORS[i % 6]} 0 5px, #fff 5px 10px)` }}>
            {lit
              ? <i className="bd-flame" style={{ animationDelay: (i * 0.13) + 's' }} />
              : <i className="bd-smoke" style={{ animationDelay: (i * 0.12) + 's' }} />}
          </span>
        ))}
      </div>
      <div className="bd-tier bd-tier-top" style={{ background: `linear-gradient(180deg, ${t.b}, ${t.a})` }}>
        <span className="bd-icing" />
        {['🍒', '✨', '🍓', '✨', '🍒'].map((e, i) => <em key={i}>{e}</em>)}
      </div>
      <div className="bd-tier bd-tier-mid" style={{ background: `linear-gradient(180deg, #fff7fb, ${t.b})` }}>
        <span className="bd-icing" />
        {['💖', '🌸', '💖', '🌸', '💖'].map((e, i) => <em key={i}>{e}</em>)}
      </div>
      <div className="bd-tier bd-tier-base" style={{ background: `linear-gradient(180deg, ${t.a}, ${t.deep})` }}>
        <span className="bd-icing" />
        <b>Happy Birthday {cfg.name}</b>
      </div>
      <div className="bd-plate" />
    </div>
  )
}

function BdCake() {
  const ageNum = Number(cfg.age) || 0
  const candles = ageNum > 0 ? Math.min(12, Math.max(3, ageNum)) : 5
  const [lit, setLit] = useState(true)
  const [blown, setBlown] = useState(0)
  const blow = () => { setLit(false); setBlown((b) => b + 1) }
  return (
    <BdShell className="bd-cake-page">
      {!lit && <Confetti n={60} runKey={blown} />}
      <h2>Make a Wish, {cfg.name} ✨</h2>
      <p className="sub">{lit
        ? 'Close your eyes, think of your biggest wish… then blow out the candles!'
        : 'Yay! Your wish is on its way to the stars 🌟 May it all come true!'}</p>
      <CakeArt candles={candles} lit={lit} age={ageNum || null} />
      {lit ? (
        <button className="btn bd-big-btn" onClick={blow}>Blow the candles 🕯️💨</button>
      ) : (
        <div className="bd-btn-row">
          <p className="bd-wish-done" role="status">🎉 Happy Birthday! 🎉</p>
          <button className="btn btn-ghost" onClick={() => setLit(true)}>Light them again 🔥</button>
        </div>
      )}
    </BdShell>
  )
}

function BdMemories() {
  const [open, setOpen] = useState(null)
  const [revealed, setRevealed] = useState(() => new Set())
  const photos = cfg.photos.length ? cfg.photos : [{ src: '', caption: '', date: '', note: '' }]
  return (
    <BdShell>
      <h2>Birthday Memories 📸</h2>
      <p className="sub">Scratch each card — move your finger over it to reveal a happy moment. 🎈</p>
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
    </BdShell>
  )
}

function BdWishes() {
  const [open, setOpen] = useState(null)
  const wishes = cfg.letters.length ? cfg.letters : DEFAULT_WISHES
  const icons = ['💌', '🌟', '🎈', '🍰', '💖', '🌈', '✨', '🎁', '🦋', '🌸']
  return (
    <BdShell>
      <h2>Wishes For You 💌</h2>
      <p className="sub">Tap a card to open a birthday wish made just for you.</p>
      <div className="bd-wish-grid">
        {wishes.map((w, i) => (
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
              <button className="x" onClick={() => setOpen(null)} aria-label="Close wish"><X size={16} /></button>
              <h3>{open.title}</h3><p>{open.body}</p>
              <p style={{ marginTop: '1.2rem', fontStyle: 'italic' }}>
                {cfg.creatorName ? `— ${cfg.creatorName}` : cfg.signOff} 🎂
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </BdShell>
  )
}

function BdGift() {
  const [open, setOpen] = useState(false)
  const photos = cfg.photos.filter((p) => p.src).slice(0, 4)
  return (
    <BdShell className="bd-gift-page">
      {open && <Confetti n={54} runKey={1} />}
      <h2>A Gift For You 🎁</h2>
      <p className="sub">{open ? 'Surprise! This one is from the heart.' : 'Something special is inside… tap the box!'}</p>
      <button className={'gift bd-gift' + (open ? ' open' : '')} onClick={() => setOpen(true)}
        aria-label="Open the gift box">
        <span className="bd-gift-burst" aria-hidden="true">
          {open && ['✨', '💖', '🎈', '⭐', '💗', '🎉'].map((e, i) => (
            <i key={i} style={{ '--a': (i * 60) + 'deg' }}>{e}</i>
          ))}
        </span>
        <div className="lid"><div className="rib" /><span className="bow" /></div>
        <div className="body"><div className="rib" /></div>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 24, scale: .95 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: .35, type: 'spring', damping: 16 }}>
            {photos.length > 0 && (
              <div className="bd-gift-photos">
                {photos.map((p, i) => (
                  <img key={i} src={p.src} alt={p.caption || 'A happy memory'}
                    style={{ '--r': ((i % 2 ? 1 : -1) * (3 + i)) + 'deg' }} />
                ))}
              </div>
            )}
            <p className="glass bd-gift-msg">
              {cfg.giftMessage || `Dear ${cfg.name}, may your day be filled with cake, laughter, and everyone you love. Happy Birthday! 🎂`}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </BdShell>
  )
}

function BdBalloons() {
  const words = (cfg.reasons.length ? cfg.reasons : DEFAULT_QUALITIES).slice(0, 12)
  const [popped, setPopped] = useState(() => new Set())
  const all = popped.size >= words.length
  return (
    <BdShell className="bd-balloon-page">
      {all && <Confetti n={50} runKey={2} />}
      <h2>Pop The Balloons 🎈</h2>
      <p className="sub">Every balloon hides something wonderful about you. Tap to pop!</p>
      <div className="bd-pop-count" role="status" aria-live="polite">
        {popped.size}/{words.length} popped {all ? '— you found them all! 🎉' : ''}
      </div>
      <div className="bd-pop-grid">
        {words.map((w, i) => {
          const isPopped = popped.has(i)
          return (
            <button key={i} type="button"
              className={'bd-pop' + (isPopped ? ' popped' : '')}
              aria-label={isPopped ? w : `Pop balloon ${i + 1}`}
              onClick={() => setPopped((s) => new Set(s).add(i))}>
              {isPopped ? (
                <motion.span className="bd-pop-word" initial={{ scale: .4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 12 }}>
                  ✨ {w}
                </motion.span>
              ) : (
                <span className="bd-pop-balloon" aria-hidden="true"
                  style={{ background: `radial-gradient(circle at 32% 28%, #ffffffcc, transparent 42%), ${BALLOON_COLORS[i % BALLOON_COLORS.length]}`,
                    animationDelay: (i * 0.22) + 's' }}>
                  <i />
                </span>
              )}
            </button>
          )
        })}
      </div>
      {all && <p className="bd-wish-done">See? So many reasons to celebrate you today 💖</p>}
    </BdShell>
  )
}

function BdFinal({ onRestart }) {
  const sender = cfg.creatorName || ''
  return (
    <BdShell className="bd-final">
      <Confetti n={70} />
      <PartyBalloons n={5} />
      <div className="bd-cake-emoji" aria-hidden="true">🎉</div>
      <h2 className="bd-title shimmer">Happy Birthday,<br />{cfg.name}!</h2>
      <p className="bd-final-msg">{cfg.finalMessage}</p>
      <p className="bd-from">
        {sender ? <>With all my love,<br /><b>{sender}</b> 🎂</> : <>{cfg.signOff} 🎂</>}
      </p>
      <div className="bd-btn-row">
        <button className="btn bd-big-btn" onClick={onRestart}>Celebrate again ↺</button>
      </div>
      <div className="foot-gap" />
    </BdShell>
  )
}

export function BirthdayScreen({ stepId, onNext, onRestart, onAdvance }) {
  switch (stepId) {
    case 'cake': return <BdCake />
    case 'cakecatch': return (
      <BdShell>
        <h2>Catch The Party! 🎂</h2>
        <p className="sub">A little 3D game, just for you — build your own cake!</p>
        <Suspense fallback={<p className="sub">The party room is opening… 🎈</p>}>
          <BirthdayGame onAdvance={onAdvance} />
        </Suspense>
      </BdShell>
    )
    case 'memories': return <BdMemories />
    case 'wishes': return <BdWishes />
    case 'gift': return <BdGift />
    case 'balloons': return <BdBalloons />
    case 'final': return <BdFinal onRestart={onRestart} />
    default: return <BdWelcome onNext={onNext} />
  }
}

// ---------- dashboard card picture ----------
export function BirthdayCardArt() {
  return (
    <svg className="type-art" viewBox="0 0 320 150" role="img"
      aria-label="A birthday cake with candles, balloons and confetti"
      preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="bdCardBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3d6" />
          <stop offset=".55" stopColor="#ffd6e8" />
          <stop offset="1" stopColor="#d9c7ff" />
        </linearGradient>
        <linearGradient id="bdCardCake" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff8fb8" />
          <stop offset="1" stopColor="#e7548f" />
        </linearGradient>
      </defs>
      <rect width="320" height="150" fill="url(#bdCardBg)" />
      {/* bunting */}
      <path d="M0 6 Q160 42 320 6" fill="none" stroke="#b08968" strokeWidth="2" />
      {['#ff5c93', '#ffd166', '#38bdf8', '#a78bfa', '#34d399', '#fb923c', '#ff5c93', '#ffd166', '#38bdf8', '#a78bfa'].map((c, i) => {
        const x = 10 + i * 31
        const y = 10 + Math.sin((i / 9) * Math.PI) * 15
        return <polygon key={i} points={`${x},${y} ${x + 20},${y + 2} ${x + 10},${y + 24}`} fill={c} />
      })}
      {/* confetti */}
      {[[28, 58], [66, 40], [108, 66], [214, 52], [254, 70], [292, 44], [44, 96], [278, 102], [140, 34], [186, 38]].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="8" height="4" rx="2"
          fill={CONFETTI_COLORS[i % CONFETTI_COLORS.length]}
          transform={`rotate(${i * 37} ${x} ${y})`} />
      ))}
      {/* balloons */}
      {[{ x: 44, y: 78, c: '#38bdf8' }, { x: 276, y: 74, c: '#a78bfa' }, { x: 238, y: 96, c: '#ffb020' }].map((b, i) => (
        <g key={i}>
          <ellipse cx={b.x} cy={b.y} rx="20" ry="25" fill={b.c} />
          <ellipse cx={b.x - 7} cy={b.y - 9} rx="6" ry="9" fill="#ffffff" opacity=".55" />
          <polygon points={`${b.x - 4},${b.y + 25} ${b.x + 4},${b.y + 25} ${b.x},${b.y + 32}`} fill={b.c} />
          <path d={`M${b.x} ${b.y + 32} q6 10 -2 20`} fill="none" stroke="#8a6d8a" strokeWidth="1.6" />
        </g>
      ))}
      {/* cake */}
      <g>
        {[128, 148, 168, 188].map((x, i) => (
          <g key={x}>
            <rect x={x} y="52" width="7" height="26" rx="3"
              fill={['#ff5c93', '#38bdf8', '#ffb020', '#34d399'][i]} />
            <ellipse cx={x + 3.5} cy="45" rx="4.5" ry="7.5" fill="#ffb020" />
            <ellipse cx={x + 3.5} cy="47" rx="2" ry="4" fill="#fff3c4" />
          </g>
        ))}
        <rect x="112" y="78" width="96" height="26" rx="8" fill="#fff7fb" />
        <path d="M112 86 q12 12 24 0 q12 12 24 0 q12 12 24 0 q12 12 24 0 v-8 h-96z" fill="#ffb3d3" />
        <rect x="98" y="104" width="124" height="30" rx="9" fill="url(#bdCardCake)" />
        <path d="M98 113 q15 13 31 0 q15 13 31 0 q15 13 31 0 q15 13 31 0 v-9 h-124z" fill="#fff0f6" />
        <ellipse cx="160" cy="140" rx="82" ry="8" fill="#ffffff" opacity=".85" />
        <text x="160" y="126" textAnchor="middle" fontSize="13" fontWeight="800" fill="#ffffff">Happy Birthday</text>
      </g>
    </svg>
  )
}

// ---------- creator ----------
const MAX_WISHES = 8

export function BirthdayCreator({ basePath, account, navigate, initialDraft }) {
  const [name, setName] = useState('')
  const [creatorName, setCreatorName] = useState('')
  const [password, setPassword] = useState('')
  const [hint, setHint] = useState('')
  const [signOff, setSignOff] = useState('With lots of love.')
  const [age, setAge] = useState('')
  const [birthdayDate, setBirthdayDate] = useState('')
  const [theme, setTheme] = useState('pink-gold')
  const [welcomeMessage, setWelcomeMessage] = useState('')
  const [giftMessage, setGiftMessage] = useState('')
  const [photos, setPhotos] = useState([])
  const [wishes, setWishes] = useState(() => DEFAULT_WISHES.map((w) => ({ ...w })))
  const [qualitiesText, setQualitiesText] = useState(() => DEFAULT_QUALITIES.join('\n'))
  const [finalMessage, setFinalMessage] = useState(
    'Another year of you — and what a gift that is to everyone who knows you.\n\nMay your year be as bright, kind and wonderful as you are. Happy Birthday!')
  const [music, setMusic] = useState('musicbox')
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
    () => qualitiesText.split('\n').map((r) => r.trim()).filter(Boolean),
    [qualitiesText])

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
    stopMusic(); setPreviewing(false)
    setMusicFile(''); setMusicName(''); setMusicSize(0)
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

  const buildDesign = () => ({
    type: 'birthday',
    name: name.trim(),
    creatorName: creatorName.trim(),
    password: password.trim(),
    hint: hint.trim(),
    signOff: signOff.trim(),
    age: age === '' ? '' : Number(age),
    birthdayDate,
    theme,
    welcomeMessage: welcomeMessage.trim(),
    giftMessage: giftMessage.trim(),
    photos,
    letters: wishes.map((w) => ({ title: w.title.trim(), body: w.body.trim() }))
      .filter((w) => w.title || w.body),
    reasons: qualities.slice(0, 12),
    music, musicFile, musicName,
    finalMessage: finalMessage.trim(),
  })

  const loadDesign = (d) => {
    if (!d || typeof d !== 'object') return
    stopMusic(); setPreviewing(false)
    setName(d.name || ''); setCreatorName(d.creatorName || '')
    setPassword(d.password || ''); setHint(d.hint || '')
    setSignOff(d.signOff || 'With lots of love.')
    setAge(d.age === '' || d.age == null ? '' : String(d.age))
    setBirthdayDate(d.birthdayDate || '')
    setTheme(themeFor(d.theme).id)
    setWelcomeMessage(d.welcomeMessage || ''); setGiftMessage(d.giftMessage || '')
    setPhotos(Array.isArray(d.photos) ? d.photos.slice(0, MAX_PHOTOS) : [])
    setWishes(Array.isArray(d.letters) && d.letters.length
      ? d.letters.map((l) => ({ title: l.title || '', body: l.body || '' }))
      : DEFAULT_WISHES.map((w) => ({ ...w })))
    setQualitiesText(Array.isArray(d.reasons) && d.reasons.length
      ? d.reasons.join('\n') : DEFAULT_QUALITIES.join('\n'))
    setMusic(d.music || 'musicbox'); setMusicFile(d.musicFile || '')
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
        ? 'Draft saved 🎂 (your photos/music are large, so the draft is large too — it will work, it may just load a little slowly.)'
        : 'Draft saved 🎂 You will find it in "My drafts" on your dashboard.')
    } catch (err) {
      setError(err.message || 'Could not save the draft.')
    } finally { setDraftBusy(false) }
  }

  const generate = async (e) => {
    e.preventDefault()
    setError(''); setResult(null); setCopied(false)
    if (!name.trim()) return setError('Please enter the birthday person\'s name.')
    if (!password.trim()) return setError('Please set a special key (password) — the surprise will open only when they enter it.')
    if (password.trim().length > 64) return setError('Please keep the special key a little shorter (up to 64 characters).')
    if (age !== '' && (!Number.isInteger(Number(age)) || Number(age) < 1 || Number(age) > 120)) {
      return setError('Please enter a valid age (1–120), or leave it empty.')
    }
    if (!wishes.some((w) => w.title.trim() || w.body.trim())) {
      return setError('Please keep at least one birthday wish.')
    }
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
          type: 'birthday', publishedId: data.id, publishedLink: link,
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

  const waText = result
    ? encodeURIComponent(`Happy Birthday${name.trim() ? ', ' + name.trim() : ''}! 🎂 I made a little surprise for you 🎉\n${result.link}\nYou will find the hint at the gate… 😉`)
    : ''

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
        <div className="bd-creator-art"><BirthdayCardArt /></div>
        <h1 style={{ fontSize: '2rem' }}>Create a Birthday Surprise 🎂</h1>
        <p className="sub" style={{ marginBottom: '1.2rem' }}>
          Design a birthday party in a link — a cake to blow out, scratch photos,
          wishes, a gift box and balloons to pop. Then send the short link!
        </p>

        <AccountBar account={account} navigate={navigate} />
        {account.user && editingDraftId && (
          <p className="account-note" role="status">✏️ You are editing a draft — tap "Save draft" below to save your changes.</p>
        )}

        <label className="field">
          <span>Birthday person's name *</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60}
            placeholder="For example: Priya" autoComplete="off" />
        </label>

        <label className="field">
          <span>Your name (the sender)</span>
          <input value={creatorName} onChange={(e) => setCreatorName(e.target.value)} maxLength={60}
            placeholder="For example: Arjun" autoComplete="off" />
          <small>Shown as "With lots of love, from …" in the surprise.</small>
        </label>

        <div className="bd-two-col">
          <label className="field">
            <span>Turning age (optional)</span>
            <input type="number" min="1" max="120" value={age}
              onChange={(e) => setAge(e.target.value)} placeholder="e.g. 21" />
            <small>Shown on the cake as a topper.</small>
          </label>
          <label className="field">
            <span>Birthday date (optional)</span>
            <input type="date" value={birthdayDate}
              onChange={(e) => setBirthdayDate(e.target.value)} />
            <small>Just for your draft record.</small>
          </label>
        </div>

        <div className="field">
          <span>Party theme 🎨</span>
          <div className="bd-theme-grid" role="radiogroup" aria-label="Choose a party theme">
            {BIRTHDAY_THEMES.map((th) => (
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

        <label className="field">
          <span>Special key (password) *</span>
          <input value={password} onChange={(e) => setPassword(e.target.value)} maxLength={64}
            placeholder="For example, a date or a number" autoComplete="off" />
          <small>This key is only for the birthday person — without it, the surprise will not open.</small>
        </label>

        <label className="field">
          <span>Hint for the key (shown to whoever opens the link)</span>
          <input value={hint} onChange={(e) => setHint(e.target.value)} maxLength={120}
            placeholder="For example: your birth date, like 1402" autoComplete="off" />
          <small>The hint will be shown at the gate to help them remember the key.</small>
        </label>

        <label className="field">
          <span>Welcome message (optional)</span>
          <textarea value={welcomeMessage} rows={3} maxLength={500}
            placeholder="Today is all about you…"
            onChange={(e) => setWelcomeMessage(e.target.value)} />
          <small>Shown on the first page under "Happy Birthday". Leave empty for our sweet default.</small>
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
          <small>Happy moments together work best. No photos? Pretty party cards will open instead.</small>
        </div>

        <div className="field">
          <span>Birthday wishes — tap-to-open cards 💌</span>
          {wishes.map((w, i) => (
            <div className="letter-edit" key={i}>
              <div className="letter-edit-head">
                <input value={w.title} maxLength={120} aria-label={`Wish ${i + 1} title`}
                  onChange={(e) => setWishes((arr) => arr.map((x, k) => k === i ? { ...x, title: e.target.value } : x))} />
                <button type="button" className="icon-btn" aria-label={`Remove wish ${i + 1}`}
                  onClick={() => setWishes((arr) => arr.filter((_, k) => k !== i))}>
                  <Trash2 size={15} />
                </button>
              </div>
              <textarea value={w.body} rows={4} maxLength={3000} aria-label={`Wish ${i + 1} body`}
                onChange={(e) => setWishes((arr) => arr.map((x, k) => k === i ? { ...x, body: e.target.value } : x))} />
            </div>
          ))}
          {wishes.length < MAX_WISHES && (
            <button type="button" className="btn btn-ghost small-btn"
              onClick={() => setWishes((arr) => [...arr, { title: 'One more wish ✨', body: '' }])}>
              <Plus size={15} /> Add another wish
            </button>
          )}
        </div>

        <label className="field">
          <span>Wonderful things about them — one per line ({Math.min(qualities.length, 12)} balloons)</span>
          <textarea value={qualitiesText} rows={6} onChange={(e) => setQualitiesText(e.target.value)} />
          <small>Each line hides inside a balloon they pop. Up to 12 balloons.</small>
        </label>

        <label className="field">
          <span>Gift box message 🎁</span>
          <textarea value={giftMessage} rows={3} maxLength={500}
            placeholder="May your day be filled with cake, laughter and everyone you love…"
            onChange={(e) => setGiftMessage(e.target.value)} />
          <small>Revealed when they open the gift box, with your photos bursting out.</small>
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
                : 'You can also add your own song from your device (up to 6 MB, MP3 is best) — a birthday song works beautifully.'}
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
            placeholder="With lots of love." autoComplete="off" />
        </label>

        <div className="creator-preview bd-preview" aria-label="Small preview">
          <PartyPopper size={20} />
          <p>
            A birthday party is ready for <b>{name.trim() || 'them'}</b>
            {age ? <> turning <b>{age}</b></> : null} — {photos.length} photo
            {photos.length === 1 ? '' : 's'}, {wishes.length} wishes, {Math.min(qualities.length, 12)} balloons,
            a cake to blow out and a gift to open. 🎂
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

        <button className="btn creator-generate bd-generate" type="submit" disabled={busy || photoBusy}>
          <Link2 size={18} style={{ display: 'inline', marginRight: 7, verticalAlign: -3 }} />
          {busy ? 'Creating your link…' : 'Generate Birthday Link 🎂'}
        </button>

        {result && (
          <div className="creator-result" ref={resultRef} role="status">
            <h2 style={{ fontSize: '1.6rem' }}>Your birthday link is ready! 🎉</h2>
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
        <p className="bd-creator-foot"><Cake size={15} /> Cake · <GiftIcon size={15} /> Gift · <Heart size={15} /> Wishes · <Sparkles size={15} /> Confetti</p>
      </form>
    </div>
  )
}
