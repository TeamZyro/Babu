// Christmas Surprise + New Year Surprise link types: creator (shared
// TypeCreator, lazy to avoid account cycle like valentine.jsx) +
// recipient journey. Exports SEASONAL_TYPES, SeasonalCardArt,
// SeasonalCreator, SEASONAL_STEPS, SeasonalScreen. Styles .sn-* in index.css.
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import cfg from './config'
import { ScratchCard, PhotoArt, RevealAllNote, captionFor } from './scratch'

const TypeCreator = lazy(() =>
  import('./typecreator').then((m) => ({ default: m.TypeCreator })))

const themeVars = (t) => ({
  '--bd-a': t.a, '--bd-b': t.b, '--bd-c': t.c, '--bd-deep': t.deep, '--bd-soft': t.soft,
})
const CONFETTI_COLORS = ['#ff5c93', '#ffd166', '#7dd3fc', '#a78bfa', '#4ade80', '#fb923c']
function SnConfetti({ n = 42, runKey = 0 }) {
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
function Snowfall({ n = 36 }) {
  const flakes = useMemo(() => Array.from({ length: n }, (_, i) => {
    const r = (s) => { const x = Math.sin(s * 733) * 10000; return x - Math.floor(x) }
    return { left: r(i + 1) * 100, size: 5 + r(i + 40) * 9, delay: -r(i + 80) * 9, dur: 6 + r(i + 120) * 6, drift: (r(i + 160) - .5) * 70 }
  }), [n])
  return (
    <div className="sn-snow" aria-hidden="true">
      {flakes.map((f, i) => (
        <i key={i} style={{
          left: f.left + '%', width: f.size, height: f.size,
          animationDelay: f.delay + 's', animationDuration: f.dur + 's', '--drift': f.drift + 'px',
        }} />
      ))}
    </div>
  )
}

export const SEASONAL_TYPES = [
  { type: 'christmas', emoji: '🎄', name: 'Christmas Surprise', date: 'Dec 25',
    desc: 'A snowy Christmas tree to light up ornament by ornament, each one hiding a wish, with a gift waiting at the end.',
    route: '/create-christmas' },
  { type: 'new-year', emoji: '🎆', name: 'New Year Surprise', date: 'Jan 1',
    desc: 'Tap the midnight sky and launch fireworks — every burst opens a wish for the brand-new year.',
    route: '/create-new-year' },
]
export const upcomingYear = () => {
  const now = new Date()
  return now.getMonth() === 0 && now.getDate() === 1 ? now.getFullYear() : now.getFullYear() + 1
}
const th = (id, label, desc, a, b, c, deep, soft) => ({ id, label, desc, a, b, c, deep, soft })
const META = {
  christmas: {
    heroId: 'tree', heroLabel: 'The Christmas Tree',
    floaters: ['🎄', '❄️', '⭐', '🎁', '🔔', '❄️', '✨'],
    rain: ['❄️', '🎄', '⭐', '🎁', '🔔', '❄️', '✨', '🎀'],
    noteIcons: ['🎄', '💌', '⭐', '🎁', '🔔', '❄️', '🕯️', '🎀'],
    welcomeTitle: 'Merry Christmas,\n{name}! 🎄',
    welcomeDefault: 'The snow is falling, the lights are waiting, and someone has decorated a whole tree just for you. Every ornament is hiding a wish.',
    startLabel: 'Light up my tree 🎄',
    themes: [
      th('pine-gold', '🌲 Pine & Gold', 'Deep pine green with golden lights', '#15803d', '#bbf7d0', '#f59e0b', '#14532d', '#f0fdf4'),
      th('crimson-christmas', '🎀 Crimson Christmas', 'Classic red, gold and cream', '#dc2626', '#fecaca', '#f59e0b', '#7f1d1d', '#fff5f5'),
      th('snowy-mint', '❄️ Snowy Mint', 'Fresh mint under soft snow', '#0d9488', '#ccfbf1', '#f472b6', '#134e4a', '#f0fdfa'),
      th('royal-night', '🌙 Royal Night', 'Midnight blue with starlight', '#1d4ed8', '#bfdbfe', '#fbbf24', '#172554', '#eff6ff'),
    ],
    specialKey: 'giftMessage', specialLabel: 'Message inside the gift 🎁',
    specialPlaceholder: 'You are the best gift this year gave me…',
    specialSmall: 'Revealed when the gift box opens on the final page.',
    specialDefault: 'You are the best gift this year gave me, {name}. Merry Christmas — may your heart stay as warm as this moment, always. 🎄',
    extraFields: [
      { key: 'treeStyle', label: 'Tree style 🎄', type: 'text', placeholder: 'Classic, Snowy, Golden or Candy',
        small: 'Type one — the tree decorations will match that style.' },
      { key: 'ornamentCount', label: 'How many ornaments? (5–10)', type: 'number', min: 5, max: 10, placeholder: '8',
        small: 'Each ornament hides one wish from your list below.',
        error: 'Please enter how many ornaments (5–10), or leave it empty for 8.' },
    ],
    cardsLabel: 'Christmas notes — tap-to-open cards 💌', addCardLabel: 'Add another Christmas note',
    newCardTitle: 'One more note 🎄',
    defaultCards: [
      { title: 'Warmest wishes 🎄', body: 'May your Christmas be wrapped in happiness and tied with love.\n\nYou make every season brighter just by being in it.' },
      { title: 'My favourite gift 🎁', body: 'Of everything under every tree in the world, nothing compares to having you in my life.\n\nThank you for being you.' },
      { title: 'Snowy thoughts ❄️', body: 'Like snowflakes, no two moments with you are the same — and every single one is beautiful.\n\nMerry Christmas!' },
    ],
    qualitiesLabel: 'Wishes hidden in the ornaments — one per line',
    qualitiesSmall: 'One wish lights up with each ornament. Up to 12.',
    defaultQualities: [
      'May your heart stay warm all winter', 'May every dream find its way to you',
      'May laughter fill your home', 'May you always feel this loved',
      'May the new year be gentle with you', 'May your smile never fade',
      'May magic follow you everywhere', 'May we share a hundred more Christmases',
    ],
    defaultFinal: 'The tree is lit, the gift is open, and my heart is full — because of you.\n\nMerry Christmas, my love. May your life sparkle the way you make mine sparkle.',
    finalTitle: 'Merry Christmas,\n{name}! 🎄', defaultSignOff: 'With love and twinkling lights.',
    foot: '🎄 Tree · 💌 Notes · 📸 Memories · 🎁 A gift for you',
  },
  'new-year': {
    heroId: 'fireworks', heroLabel: 'Fireworks',
    floaters: ['🎆', '✨', '🎇', '⭐', '🥂', '✨', '🎉'],
    rain: ['🎆', '✨', '🎇', '⭐', '🎉', '🥂', '✨', '💖'],
    noteIcons: ['🎆', '💌', '⭐', '🥂', '✨', '🎉', '🌙', '💖'],
    welcomeTitle: 'Happy New Year,\n{name}! 🎆',
    welcomeDefault: 'The clock is ticking, the sky is ready, and a brand-new year is about to begin — with a sky full of wishes, all of them for you.',
    startLabel: 'Launch the fireworks 🎆',
    themes: [
      th('midnight-gold', '🌙 Midnight Gold', 'Midnight sky, golden sparks', '#b45309', '#fde68a', '#f43f5e', '#1e1b4b', '#fffbeb'),
      th('fireworks-purple', '💜 Fireworks Purple', 'Royal purple party sky', '#7c3aed', '#ddd6fe', '#f472b6', '#2e1065', '#f5f0ff'),
      th('champagne', '🥂 Champagne', 'Soft champagne and rose', '#c29a5b', '#f3e5cf', '#e7548f', '#6b4e1e', '#fffdf7'),
      th('aurora', '🌌 Aurora', 'Teal aurora over midnight', '#0d9488', '#99f6e4', '#818cf8', '#042f2e', '#f0fdfa'),
    ],
    specialKey: 'giftMessage', specialLabel: 'Your New Year message 🎆',
    specialPlaceholder: 'This year, I wish you everything your heart quietly hopes for…',
    specialSmall: 'Revealed after the grand finale firework.',
    specialDefault: 'This year, {name}, I wish you everything your heart quietly hopes for — and I hope I get to be beside you for all of it. Happy New Year! 🎆',
    extraFields: [
      { key: 'newYear', label: 'Which year?', type: 'number', min: 2026, max: 2100, placeholder: String(upcomingYear()),
        small: 'Shown in big golden numbers in the sky.',
        error: 'Please enter the year (for example 2027), or leave it empty.' },
      { key: 'fireworkCount', label: 'How many fireworks? (5–12)', type: 'number', min: 5, max: 12, placeholder: '8',
        small: 'Each firework opens one wish from your list below.',
        error: 'Please enter how many fireworks (5–12), or leave it empty for 8.' },
    ],
    cardsLabel: 'New Year notes — tap-to-open cards 💌', addCardLabel: 'Add another New Year note',
    newCardTitle: 'One more note 🎆',
    defaultCards: [
      { title: 'A fresh page ✨', body: 'A new year is a fresh page, and I cannot wait to see what beautiful things you write on yours.\n\nI will be cheering on every line.' },
      { title: 'My resolution 💖', body: 'My only resolution this year is simple: more moments with you, more laughter with you, more of us.\n\nEverything else is bonus.' },
      { title: 'To the year ahead 🥂', body: 'May it bring you soft mornings, brave dreams, kind people and reasons to smile every single day.\n\nHappy New Year!' },
    ],
    qualitiesLabel: 'Wishes in the fireworks — one per line',
    qualitiesSmall: 'One wish bursts open with each firework. Up to 12.',
    defaultQualities: [
      'May your dreams come true this year', 'May health and happiness follow you',
      'May every month bring a surprise', 'May your heart stay light and brave',
      'May success find you early', 'May love surround you always',
      'May we make a hundred new memories', 'May this be your best year yet',
    ],
    defaultFinal: 'The sky has spoken: this year is going to be beautiful — especially with you in it.\n\nHappy New Year, my love. Here is to us, and to everything ahead.',
    finalTitle: 'Happy New Year,\n{name}! 🎆', defaultSignOff: 'To a beautiful year ahead.',
    foot: '🎆 Fireworks · 💌 Notes · 📸 Memories · 🥂 New beginnings',
  },
}
export const SEASONAL_STEPS = Object.fromEntries(
  SEASONAL_TYPES.map((v) => [v.type, [
    { id: 'welcome', label: 'Welcome' },
    { id: META[v.type].heroId, label: META[v.type].heroLabel },
    { id: 'memories', label: 'Memories' },
    { id: 'notes', label: v.type === 'christmas' ? 'Christmas Notes' : 'New Year Notes' },
    { id: 'final', label: v.type === 'christmas' ? 'Merry Christmas' : 'Happy New Year' },
  ]]),
)
const metaFor = (type) => META[type] || META.christmas
const typeFor = (type) => SEASONAL_TYPES.find((v) => v.type === type) || SEASONAL_TYPES[0]
const themeForType = (type, id) => metaFor(type).themes.find((t) => t.id === id) || metaFor(type).themes[0]
const fill = (text) => String(text || '')
  .replaceAll('{name}', cfg.name || 'my love')
  .replaceAll('{sender}', cfg.creatorName || 'me')
const cfgText = (key) => (typeof cfg[key] === 'string' ? cfg[key].trim() : '')
const cfgNum = (key, fallback, min, max) => {
  const n = Number(cfg[key])
  return Number.isFinite(n) && n > 0 ? Math.max(min, Math.min(max, Math.round(n))) : fallback
}
const reasonsFor = (type) => {
  const r = Array.isArray(cfg.reasons) ? cfg.reasons.filter((x) => typeof x === 'string' && x.trim()) : []
  return r.length && r.length <= 12 ? r : metaFor(type).defaultQualities
}
const notesFor = (type) => {
  const l = Array.isArray(cfg.letters) ? cfg.letters.filter((x) => x && (x.title || x.body)) : []
  const isBuiltin = l.some((x) => /Open when you miss me/i.test(x.title || ''))
  return l.length && !isBuiltin ? l : metaFor(type).defaultCards
}
const specialFor = (type) => cfgText(metaFor(type).specialKey) || fill(metaFor(type).specialDefault)
const yearFor = () => cfgNum('newYear', upcomingYear(), 2026, 2100)

// ---------- pictured card art ----------
function Spark({ x, y, s = 1, f = '#fbbf24' }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} fill={f}
    d="M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4 Z" />
}
function TreeSvg({ lit = 1, style = 'classic', className = '' }) {
  const greens = style === 'snowy' ? ['#2f9e6e', '#3cb87f', '#57cc99']
    : style === 'golden' ? ['#2e7d4f', '#35935e', '#43a96e']
    : style === 'candy' ? ['#1f9d6c', '#27b37d', '#35c98f']
    : ['#166534', '#15803d', '#22a355']
  const orn = ['#ef4444', '#f59e0b', '#ec4899', '#38bdf8', '#a78bfa', '#f43f5e', '#facc15', '#34d399']
  const pos = [[160, 52], [138, 78], [182, 78], [122, 106], [160, 100], [198, 106], [108, 134], [146, 130], [182, 130], [214, 134]]
  return (
    <svg className={className} viewBox="0 0 320 190" role="img" aria-label="A decorated Christmas tree">
      <polygon points="160,18 104,84 216,84" fill={greens[0]} />
      <polygon points="160,52 88,124 232,124" fill={greens[1]} />
      <polygon points="160,88 72,162 248,162" fill={greens[2]} />
      {style === 'snowy' && (
        <g fill="#ffffff" opacity=".9">
          <ellipse cx="160" cy="30" rx="26" ry="8" /><ellipse cx="128" cy="76" rx="34" ry="9" />
          <ellipse cx="196" cy="76" rx="30" ry="9" /><ellipse cx="104" cy="118" rx="38" ry="10" />
          <ellipse cx="216" cy="118" rx="36" ry="10" />
        </g>
      )}
      <path d="M104 74 Q160 96 216 74 M88 112 Q160 138 232 112 M76 150 Q160 176 244 150"
        fill="none" stroke={style === 'candy' ? '#f43f5e' : '#fbbf24'} strokeWidth="3.4"
        strokeDasharray="1 9" strokeLinecap="round" opacity={0.35 + lit * 0.65} />
      {pos.map(([x, y], i) => (
        <g key={i} opacity={i / pos.length < lit ? 1 : 0.35}>
          <circle cx={x} cy={y} r="8.5" fill={orn[i % orn.length]} />
          <circle cx={x - 3} cy={y - 3} r="2.6" fill="#fff" opacity=".85" />
        </g>
      ))}
      <rect x="150" y="160" width="20" height="18" rx="3" fill="#7c4a21" />
      <g transform="translate(160 16)" opacity={lit >= 1 ? 1 : 0.55}>
        <path d="M0 -15 L4 -4 L15 -4 L6 3 L9 14 L0 7 L-9 14 L-6 3 L-15 -4 L-4 -4 Z"
          fill="#facc15" stroke="#d97706" strokeWidth="1.6" />
        {lit >= 1 && <circle r="21" fill="#fde68a" opacity=".35" />}
      </g>
    </svg>
  )
}
function FireworkBurst({ x, y, s = 1, color = '#f472b6' }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2
        return <line key={i} x1={Math.cos(a) * 8} y1={Math.sin(a) * 8}
          x2={Math.cos(a) * 30} y2={Math.sin(a) * 30} stroke={color}
          strokeWidth="3.4" strokeLinecap="round" />
      })}
      {Array.from({ length: 12 }, (_, i) => {
        const a = ((i + .5) / 12) * Math.PI * 2
        return <circle key={'d' + i} cx={Math.cos(a) * 38} cy={Math.sin(a) * 38} r="3" fill="#fde68a" />
      })}
      <circle r="5" fill="#fff" />
    </g>
  )
}
export function SeasonalCardArt({ type }) {
  const v = typeFor(type)
  const bg = `snBg-${v.type}`
  return (
    <svg className="type-art" viewBox="0 0 320 150" role="img"
      aria-label={`${v.name} (${v.date}) pictured card`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="0" y2="1">
          {v.type === 'christmas'
            ? <><stop offset="0" stopColor="#0b2e4f" /><stop offset=".6" stopColor="#14532d" /><stop offset="1" stopColor="#fef9ec" /></>
            : <><stop offset="0" stopColor="#0f0c29" /><stop offset=".55" stopColor="#302b63" /><stop offset="1" stopColor="#7c2d5e" /></>}
        </linearGradient>
      </defs>
      <rect width="320" height="150" fill={`url(#${bg})`} />
      {v.type === 'christmas' ? (
        <g>
          {[[28, 22], [70, 12], [252, 16], [292, 34], [44, 58], [282, 74]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 2 ? 2.4 : 3.4} fill="#fff" opacity=".9" />
          ))}
          <circle cx="282" cy="26" r="13" fill="#fff3c9" />
          <ellipse cx="160" cy="146" rx="150" ry="12" fill="#ffffff" />
          <g transform="translate(52 -18) scale(.68)"><TreeSvg lit={1} /></g>
          <g>
            <rect x="36" y="112" width="40" height="30" rx="5" fill="#dc2626" />
            <rect x="32" y="104" width="48" height="11" rx="5" fill="#991b1b" />
            <rect x="52" y="104" width="8" height="38" fill="#fde68a" />
            <rect x="246" y="116" width="36" height="26" rx="5" fill="#2563eb" />
            <rect x="242" y="108" width="44" height="11" rx="5" fill="#1e40af" />
            <rect x="260" y="108" width="8" height="34" fill="#fde68a" />
          </g>
          <text x="160" y="140" textAnchor="middle" fontSize="13" fontWeight="900" fill="#14532d">Dec 25</text>
        </g>
      ) : (
        <g>
          {[[26, 18], [66, 34], [120, 12], [204, 20], [262, 12], [298, 44], [44, 74], [284, 86]].map(([x, y], i) => (
            <Spark key={i} x={x} y={y} s={.65} f="#fde68a" />
          ))}
          <FireworkBurst x={78} y={52} s={1.05} color="#f472b6" />
          <FireworkBurst x={244} y={44} s={.9} color="#38bdf8" />
          <FireworkBurst x={162} y={34} s={.7} color="#facc15" />
          <path d="M0 150 V112 h34 v-18 h26 v18 h30 V96 h28 v16 h34 V88 h30 v24 h32 v-14 h28 v14 h30 v-20 h28 v38 Z"
            fill="#14102e" />
          {[[18, 122], [48, 104], [82, 122], [104, 108], [136, 122], [168, 100], [198, 122], [228, 108], [258, 122], [292, 110]].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="7" height="9" fill="#fde68a" opacity=".95" />
          ))}
          <text x="160" y="92" textAnchor="middle" fontSize="30" fontWeight="900"
            fill="#fde68a" stroke="#b45309" strokeWidth=".8">{upcomingYear()}</text>
        </g>
      )}
    </svg>
  )
}

// ---------- journey shell / shared steps ----------
function SnShell({ type, children, className = '' }) {
  const m = metaFor(type)
  const t = themeForType(type, cfg.theme)
  return (
    <section className={'sec tp-sec vw-sec sn-sec ' + className} style={themeVars(t)}>
      {type === 'christmas' && <Snowfall />}
      <div className="vw-floaters" aria-hidden="true">
        {m.floaters.map((s, i) => (
          <span key={i} style={{ left: (3 + i * 15) + '%', animationDelay: (i * 0.35) + 's' }}>{s}</span>
        ))}
      </div>
      {children}
    </section>
  )
}
function ContinueBtn({ onAdvance, label = 'Continue →' }) {
  if (!onAdvance) return null
  return <div className="bd-btn-row">
    <button type="button" className="btn bd-big-btn" onClick={onAdvance}>{label}</button>
  </div>
}
function SnWelcome({ type, onNext }) {
  const v = typeFor(type); const m = metaFor(type); const sender = cfg.creatorName || ''
  return (
    <SnShell type={type} className="vw-welcome">
      <SnConfetti n={30} />
      <div className="vw-welcome-art"><SeasonalCardArt type={type} /></div>
      <p className="bd-age-badge">{v.emoji} {v.name} · {v.date} {v.emoji}</p>
      <h1 className="bd-title shimmer">{fill(m.welcomeTitle)}</h1>
      <p className="bd-lead">{cfg.welcomeMessage || m.welcomeDefault}</p>
      {sender && <p className="bd-from">With all my love, <b>{sender}</b> {v.emoji}</p>}
      <button type="button" className="btn bd-big-btn" onClick={onNext}>{m.startLabel}</button>
      <p className="sub" style={{ marginTop: '1rem' }}>
        A little surprise, scratch memories and notes are waiting — one by one!
      </p>
    </SnShell>
  )
}
function SnMemories({ type }) {
  const v = typeFor(type)
  const [open, setOpen] = useState(null)
  const [revealed, setRevealed] = useState(() => new Set())
  const photos = cfg.photos.length ? cfg.photos : [{ src: '', caption: '', date: '', note: '' }]
  return (
    <SnShell type={type}>
      <h2>Our Memories 📸</h2>
      <p className="sub">Scratch each card — move your finger over it to reveal a moment from our story. {v.emoji}</p>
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
          <motion.div className="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div className="lb-card" initial={{ scale: .8, rotate: -3 }}
              animate={{ scale: 1, rotate: 0 }} onClick={(e) => e.stopPropagation()}>
              <div className="ph"><PhotoArt p={open.p} i={open.i} big /></div>
              <div className="cap">{captionFor(open.p, open.i)}</div>
              <button type="button" className="btn" style={{ marginTop: 10 }}
                onClick={() => setOpen(null)}>Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </SnShell>
  )
}
function SnNotes({ type }) {
  const v = typeFor(type); const m = metaFor(type)
  const [open, setOpen] = useState(null)
  const notes = notesFor(type)
  return (
    <SnShell type={type}>
      <h2>{type === 'christmas' ? 'Christmas Notes For You 💌' : 'New Year Notes For You 💌'}</h2>
      <p className="sub">Tap a card to open a note written from my heart. {v.emoji}</p>
      <div className="bd-wish-grid">
        {notes.map((w, i) => (
          <button key={i} type="button" className="bd-wish-card glass"
            style={{ '--r': (i % 2 ? 1.6 : -1.6) + 'deg' }} onClick={() => setOpen(w)}>
            <span className="bd-wish-icon" aria-hidden="true">{m.noteIcons[i % m.noteIcons.length]}</span>
            <b>{w.title}</b><small>Tap to open</small>
          </button>
        ))}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div className="letter bd-letter" role="dialog" aria-label={open.title}
              initial={{ scaleY: 0, y: 80, opacity: 0 }} animate={{ scaleY: 1, y: 0, opacity: 1 }}
              exit={{ scaleY: 0, opacity: 0 }} transition={{ type: 'spring', damping: 18 }}
              onClick={(e) => e.stopPropagation()}>
              <button type="button" className="x" onClick={() => setOpen(null)} aria-label="Close note">
                <X size={16} />
              </button>
              <h3>{open.title}</h3><p>{open.body}</p>
              <p style={{ marginTop: '1.2rem', fontStyle: 'italic' }}>
                {cfg.creatorName ? `— ${cfg.creatorName}` : cfg.signOff} {v.emoji}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </SnShell>
  )
}
function SnFinal({ type, onRestart }) {
  const v = typeFor(type); const m = metaFor(type); const sender = cfg.creatorName || ''
  const [giftOpen, setGiftOpen] = useState(false)
  const rain = Array.from({ length: 16 }, (_, i) => ({
    emoji: m.rain[i % m.rain.length], left: 2 + (i * 6.1) % 94,
    delay: (i * 0.45) % 5.5, size: 1.25 + (i % 3) * 0.4,
  }))
  return (
    <SnShell type={type} className="vw-final">
      <SnConfetti n={60} runKey={giftOpen ? 2 : 0} />
      <div className="vw-rain" aria-hidden="true">
        {rain.map((r, i) => (
          <span key={i} style={{ left: r.left + '%', animationDelay: r.delay + 's', fontSize: r.size + 'rem' }}>{r.emoji}</span>
        ))}
      </div>
      <div className="bd-cake-emoji" aria-hidden="true">{v.emoji}</div>
      <p className="bd-age-badge">{v.name} · {type === 'new-year' ? yearFor() : v.date}</p>
      <h2 className="bd-title shimmer">{fill(m.finalTitle)}</h2>
      <p className="bd-final-msg">{cfg.finalMessage || m.defaultFinal}</p>
      {type === 'christmas' ? (
        <>
          <button type="button" className={'sn-gift' + (giftOpen ? ' open' : '')}
            aria-label={giftOpen ? 'Your gift is open' : 'Tap to open your gift'}
            aria-expanded={giftOpen} onClick={() => setGiftOpen(true)}>
            <span className="sn-gift-lid" aria-hidden="true">🎀</span>
            <span className="sn-gift-body" aria-hidden="true">{giftOpen ? '💖' : '🎁'}</span>
            <b>{giftOpen ? 'For you, with love 💖' : 'Tap to open your gift 🎁'}</b>
          </button>
          <AnimatePresence>
            {giftOpen && (
              <motion.p className="glass bd-gift-msg vw-final-special"
                initial={{ opacity: 0, y: 24, scale: .95 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ type: 'spring', damping: 15 }}>{specialFor(type)}</motion.p>
            )}
          </AnimatePresence>
        </>
      ) : (
        <p className="glass bd-gift-msg vw-final-special">{specialFor(type)}</p>
      )}
      <p className="bd-from">
        {sender
          ? <>{cfg.signOff || m.defaultSignOff}<br /><b>{sender}</b> {v.emoji}</>
          : <>{cfg.signOff || m.defaultSignOff} {v.emoji}</>}
      </p>
      <div className="bd-btn-row">
        <button type="button" className="btn bd-big-btn" onClick={onRestart}>Relive it again ↺</button>
      </div>
      <div className="foot-gap" />
    </SnShell>
  )
}

// ---------- heroes ----------
const ORN_POS = [[50, 14], [38, 28], [62, 28], [30, 44], [50, 40], [70, 44], [24, 62], [42, 58], [60, 58], [76, 62]]
const ORN_COLORS = ['#ef4444', '#f59e0b', '#ec4899', '#38bdf8', '#a78bfa', '#f43f5e', '#facc15', '#34d399', '#fb923c', '#60a5fa']
function treeStyleFor() {
  const raw = cfgText('treeStyle').toLowerCase()
  for (const k of ['snowy', 'golden', 'candy', 'classic']) if (raw.includes(k)) return k
  return 'classic'
}
function TreeHero({ onAdvance }) {
  const type = 'christmas'
  const count = cfgNum('ornamentCount', 8, 5, 10)
  const wishes = reasonsFor(type)
  const style = treeStyleFor()
  const [lit, setLit] = useState(() => new Set())
  const [last, setLast] = useState(null)
  const all = lit.size >= count
  const tap = (i) => { setLit((s) => new Set(s).add(i)); setLast(i) }
  return (
    <SnShell type={type} className="vw-hero">
      {all && <SnConfetti n={56} runKey={1} />}
      <h2>Light Up The Tree 🎄</h2>
      <p className="sub" role="status" aria-live="polite">
        {all
          ? `The whole tree is glowing, ${cfg.name}! ⭐`
          : `Tap each ornament — ${count} wishes are hiding in the lights. (${lit.size}/${count} lit)`}
      </p>
      <div className="sn-tree-stage" role="group" aria-label={`${count} ornaments to tap`}>
        <TreeSvg lit={count ? lit.size / count : 0} style={style} className="sn-tree-svg" />
        {Array.from({ length: count }, (_, i) => {
          const [x, y] = ORN_POS[i]
          const on = lit.has(i)
          return (
            <button key={i} type="button"
              className={'sn-ornament' + (on ? ' lit' : '')}
              style={{ left: x + '%', top: y + '%', '--orn': ORN_COLORS[i % ORN_COLORS.length], animationDelay: (i * .22) + 's' }}
              aria-label={on ? `Ornament ${i + 1}: ${wishes[i % wishes.length]}` : `Tap ornament ${i + 1} to light it`}
              aria-pressed={on} onClick={() => tap(i)}>
              <span aria-hidden="true">{on ? '✨' : '●'}</span>
              {!on && <small aria-hidden="true">tap</small>}
            </button>
          )
        })}
        {all && <div className="sn-star-glow" aria-hidden="true">⭐</div>}
      </div>
      <div className="vw-reason-card glass" aria-live="polite">
        {last === null
          ? <p>🎄 Your first wish is hiding in an ornament… tap one!</p>
          : (
            <motion.p key={last + '-' + lit.size} initial={{ scale: .85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 13 }}>
              ⭐ {wishes[last % wishes.length]}
            </motion.p>
          )}
      </div>
      {all && <ContinueBtn onAdvance={onAdvance} label="See our memories 📸" />}
    </SnShell>
  )
}

const FW_COLORS = ['#f472b6', '#38bdf8', '#facc15', '#a78bfa', '#4ade80', '#fb923c', '#f43f5e', '#60a5fa']
function FireworksHero({ onAdvance }) {
  const type = 'new-year'
  const count = cfgNum('fireworkCount', 8, 5, 12)
  const wishes = reasonsFor(type)
  const year = yearFor()
  const [bursts, setBursts] = useState([])
  const [last, setLast] = useState(null)
  const seq = useRef(0)
  const done = bursts.length >= count
  const launch = (e) => {
    if (done) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX ? ((e.clientX - rect.left) / rect.width) * 100 : 20 + (seq.current * 17) % 60
    const y = e.clientY ? ((e.clientY - rect.top) / rect.height) * 100 : 25 + (seq.current * 13) % 40
    const i = seq.current++
    setBursts((b) => [...b, {
      id: i, x: Math.max(10, Math.min(90, x)), y: Math.max(12, Math.min(72, y)),
      color: FW_COLORS[i % FW_COLORS.length],
    }])
    setLast(i)
  }
  useEffect(() => {
    if (!done) return undefined
    const t = setTimeout(() => setBursts((b) => b), 0)
    return () => clearTimeout(t)
  }, [done])
  return (
    <SnShell type={type} className="vw-hero">
      {done && <SnConfetti n={64} runKey={3} />}
      <h2>Fireworks For {year} 🎆</h2>
      <p className="sub" role="status" aria-live="polite">
        {done
          ? `Grand finale! Happy New Year, ${cfg.name}! 🎉`
          : `Tap the midnight sky to launch a firework — ${count} wishes are waiting. (${bursts.length}/${count})`}
      </p>
      <button type="button" className="sn-sky" onClick={launch}
        aria-label={done ? 'All fireworks launched' : 'Tap the sky to launch a firework'}>
        <span className="sn-moon" aria-hidden="true">🌙</span>
        <span className="sn-year" aria-hidden="true">{year}</span>
        {bursts.map((b) => (
          <span key={b.id} className="sn-burst" style={{ left: b.x + '%', top: b.y + '%', '--fw': b.color }} aria-hidden="true">
            {Array.from({ length: 12 }, (_, i) => (
              <i key={i} style={{ '--a': (i * 30) + 'deg' }} />
            ))}
            <b>✨</b>
          </span>
        ))}
        <span className="sn-skyline" aria-hidden="true" />
        {!bursts.length && <span className="sn-sky-hint" aria-hidden="true">Tap the sky ✨</span>}
      </button>
      <div className="vw-reason-card glass" aria-live="polite">
        {last === null
          ? <p>🎆 Your first wish is waiting in the sky… tap anywhere!</p>
          : (
            <motion.p key={last} initial={{ scale: .85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', damping: 13 }}>
              🎆 {wishes[last % wishes.length]}
            </motion.p>
          )}
      </div>
      <AnimatePresence>
        {done && (
          <motion.p className="glass bd-gift-msg" initial={{ opacity: 0, y: 24, scale: .95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', damping: 15 }}>
            {specialFor(type)}
          </motion.p>
        )}
      </AnimatePresence>
      {done && <ContinueBtn onAdvance={onAdvance} label="See our memories 📸" />}
    </SnShell>
  )
}

export function SeasonalScreen({ type, stepId, onNext, onRestart, onAdvance }) {
  const t = typeFor(type).type
  switch (stepId) {
    case 'memories': return <SnMemories type={t} />
    case 'notes': return <SnNotes type={t} />
    case 'final': return <SnFinal type={t} onRestart={onRestart} />
    case 'welcome': return <SnWelcome type={t} onNext={onNext} />
    default: return t === 'christmas'
      ? <TreeHero onAdvance={onAdvance} />
      : <FireworksHero onAdvance={onAdvance} />
  }
}

function specFor(type) {
  const v = typeFor(type); const m = metaFor(type)
  const Art = () => <SeasonalCardArt type={v.type} />
  return {
    type: v.type, emoji: v.emoji, Art,
    title: `Create a ${v.name} Link ${v.emoji}`,
    intro: `${v.desc} Add photos, notes and music, then send the short link for ${v.date}!`,
    themes: m.themes, themeLabel: `${v.name} theme 🎨`,
    defaultMusic: type === 'christmas' ? 'musicbox' : 'piano',
    defaultSignOff: m.defaultSignOff,
    nameLabel: "Your special person's name", namePlaceholder: 'For example: Priya',
    nameError: "Please enter your special person's name.",
    senderSmall: 'Shown as "With all my love, …" in the surprise.',
    extraFields: m.extraFields,
    keySmall: 'This key is only for them — without it, the surprise will not open.',
    hintPlaceholder: 'For example: the date we met, like 2512',
    welcomePlaceholder: m.welcomeDefault,
    welcomeSmall: 'Shown on the first page. Leave empty for our sweet default.',
    photosSmall: 'Your favourite moments together work best. No photos? Pretty cards will open instead.',
    cardsLabel: m.cardsLabel, addCardLabel: m.addCardLabel,
    cardsError: 'Please keep at least one note.',
    newCardTitle: m.newCardTitle,
    defaultCards: m.defaultCards,
    qualitiesLabel: m.qualitiesLabel, qualitiesSmall: m.qualitiesSmall,
    defaultQualities: m.defaultQualities,
    specialKey: m.specialKey, specialLabel: m.specialLabel,
    specialPlaceholder: m.specialPlaceholder, specialSmall: m.specialSmall,
    defaultFinal: m.defaultFinal,
    preview: (name, photos, cards, qualities) => (
      <>A {v.name} surprise is ready for <b>{name || 'your special person'}</b> — {photos} photo
        {photos === 1 ? '' : 's'}, {cards} notes, {qualities} wishes
        and one unforgettable {m.heroLabel.toLowerCase()}. {v.emoji}</>
    ),
    generateLabel: `Generate ${v.name} Link ${v.emoji}`,
    resultTitle: `Your ${v.name} link is ready! 🎉`,
    waText: (name, link) => `${type === 'christmas' ? 'Merry Christmas' : 'Happy New Year'}${name ? ', ' + name : ''}! ${v.emoji} I made a little surprise for you 💖\n${link}\nYou will find the hint at the gate… 😉`,
    foot: m.foot,
  }
}
export function SeasonalCreator({ type, basePath, account, navigate, initialDraft }) {
  const t = typeFor(type).type
  return (
    <Suspense fallback={(
      <div className="creator">
        <p className="sub" role="status">Opening the {typeFor(t).name} creator… {typeFor(t).emoji}</p>
      </div>
    )}>
      <TypeCreator key={t} spec={specFor(t)} basePath={basePath}
        account={account} navigate={navigate} initialDraft={initialDraft} />
    </Suspense>
  )
}
