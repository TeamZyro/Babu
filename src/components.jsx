import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Heart, X, RotateCcw } from 'lucide-react'
import cfg from './config'
import { Fliers, Flower } from './decor'
import { ScratchCard, PhotoArt, RevealAllNote, captionFor } from './scratch'

export function Floaters({ n = 18, kinds = ['heart', 'star', 'petal'], top = false }) {
  const items = useMemo(() => Array.from({ length: n }, (_, i) => ({
    i, k: kinds[i % kinds.length], l: Math.random() * 100, d: 8 + Math.random() * 10,
    s: Math.random() * 10, z: 12 + Math.random() * 20
  })), [n])
  const ch = { heart: '♥', star: '✦', petal: '❀' }
  return (
    <div className={'floaters' + (top ? ' top' : '')} aria-hidden="true">
      {items.map((o) => (
        <span key={o.i} className={'fl ' + o.k}
          style={{ left: o.l + '%', fontSize: o.z, animationDuration: o.d + 's', animationDelay: '-' + o.s + 's' }}>{ch[o.k]}</span>
      ))}
    </div>
  )
}

const VW_GATE = {
  christmas: ['🎄', 'A Christmas surprise is waiting for you'],
  'new-year': ['🎆', 'A New Year surprise is waiting for you'],
  'rose-day': ['🌹', 'A rose is waiting for you'],
  'propose-day': ['💍', 'A question is waiting for you'],
  'chocolate-day': ['🍫', 'Something sweet is waiting for you'],
  'teddy-day': ['🧸', 'A cuddly surprise is waiting for you'],
  'promise-day': ['🤞', 'A promise is waiting for you'],
  'hug-day': ['🫂', 'A warm hug is waiting for you'],
  'kiss-day': ['💋', 'A flying kiss is waiting for you'],
  'valentine-day': ['❤️', 'Happy Valentine\'s Day'],
}
export function Gate({ onUnlock, createHref }) {
  const [pw, setPw] = useState('')
  const [err, setErr] = useState(false)
  const [ok, setOk] = useState(false)
  const [tick, setTick] = useState(0)
  const submit = (e) => {
    e.preventDefault()
    if (pw === cfg.password) { setOk(true); setTimeout(onUnlock, 2400) }
    else { setErr(true); setTick((t) => t + 1) }
  }
  return (
    <motion.div className="gate" exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
      <Floaters n={ok ? 40 : 22} />
      <Fliers n={3} />
      <div className="gate-card glass">
        {!ok ? (
          <form onSubmit={submit} key={tick} className={err ? 'shake' : ''}>
            <div className="big-heart" style={{ display: 'inline-block' }}><Heart /></div>
            <h1 style={{ fontSize: '1.9rem' }}>{cfg.type === 'birthday'
              ? `A birthday surprise is waiting for you, ${cfg.name}! 🎂`
              : cfg.type === 'friendship'
                ? `A surprise for my favourite human, ${cfg.name}! 🤝`
                : cfg.type === 'anniversary'
                  ? `Happy Anniversary, ${cfg.name}! 💍`
                  : VW_GATE[cfg.type] ? `${VW_GATE[cfg.type][1]}, ${cfg.name}! ${VW_GATE[cfg.type][0]}` : `A little surprise is waiting for you, ${cfg.name}...`}</h1>
            <p>{cfg.type === 'birthday'
              ? 'Enter your special key to start the party.'
              : cfg.type === 'friendship'
                ? 'Enter your special key to start the fun.'
                : cfg.type === 'anniversary'
                  ? 'Enter your special key to walk through our story.'
                  : 'Enter your special key to unlock our little world.'}</p>
            {cfg.hint && <p style={{ fontWeight: 700 }}>💡 Hint: {cfg.hint}</p>}
            <input type="password" inputMode="numeric" autoComplete="off" value={pw}
              onChange={(e) => { setPw(e.target.value); setErr(false) }} aria-label="Secret key" placeholder="••••" />
            <div className="err" role="alert">{err ? "Oops! That's not our magic key. Try again, sweetheart." : ''}</div>
            <button className="btn" type="submit"><Heart size={16} style={{ display: 'inline', marginRight: 6, verticalAlign: -2 }} fill="currentColor" />Unlock</button>
            {createHref && (
              <p style={{ margin: '1.1rem 0 0' }}>
                <a className="create-entry" href={createHref}>💌 Create your own link — design a surprise for someone</a>
              </p>
            )}
          </form>
        ) : (
          <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <div className="big-heart" style={{ display: 'inline-block' }}><Heart /></div>
            <h1 style={{ fontSize: '1.9rem' }}>{cfg.type === 'birthday'
              ? `Happy Birthday, ${cfg.name}! 🎉`
              : cfg.type === 'friendship'
                ? `Hey bestie, ${cfg.name}! ⭐`
                : cfg.type === 'anniversary'
                  ? `Happy Anniversary, ${cfg.name}! 💖`
                  : VW_GATE[cfg.type] ? `${VW_GATE[cfg.type][1]}, ${cfg.name}! ${VW_GATE[cfg.type][0]}` : `Welcome to your little universe, ${cfg.name}! ❤️`}</h1>
          </motion.div>
        )}
      </div>
    </motion.div>
  )
}

const links = [['home', 'Home'], ['memories', 'Memories'], ['letters', 'Letters'], ['reasons', 'Reasons'], ['gift', 'Gift'], ['countdown', 'Countdown'], ['final', 'Forever']]
export function Nav() {
  return <nav className="nav" aria-label="Sections">{links.map(([id, t]) => <a key={id} href={'#' + id}>{t}</a>)}</nav>
}

export function Hero({ onNext }) {
  const [taps, setTaps] = useState(0)
  return (
    <header id="home" className="hero">
      <Flower size={46} /><h1 className="shimmer">Hey {cfg.name}, This Little World Is Just For You ❤️</h1>
      <p style={{ maxWidth: '30rem', fontSize: '1.1rem' }}>If I could create a universe, I would still choose you in every single one.</p>
      <button className="big-heart" onClick={() => setTaps(taps + 1)} aria-label="Tap the heart"><Heart /></button>
      <small aria-live="polite">{taps ? `You've tapped my heart ${taps} ${taps === 1 ? 'time' : 'times'}. It beats for you.` : 'Tap the heart.'}</small>
      <div style={{ display: 'flex', gap: '.8rem', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button className="btn" onClick={onNext}>Enter Our Love Story ❤️</button>
      </div>
      <p className="sub" style={{ margin: 0 }}>Every surprise will open one by one — just keep tapping Next 💖</p>
    </header>
  )
}

export function Gallery() {
  const [open, setOpen] = useState(null)
  const [revealed, setRevealed] = useState(() => new Set())
  return (
    <section id="memories" className="sec">
      <h2>Our Memories</h2>
      <p className="sub">Scratch each photo — move your finger over it to reveal a memory. 💝</p>
      <div className="grid">
        {cfg.photos.map((p, i) => (
          <ScratchCard key={i} p={p} i={i}
            onReveal={(idx) => setRevealed((s) => new Set(s).add(idx))}
            onOpen={(photo, idx) => setOpen({ p: photo, i: idx })} />
        ))}
      </div>
      <RevealAllNote done={revealed.size} total={cfg.photos.length} />
      <AnimatePresence>
        {open && (
          <motion.div className="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div className="lb-card" initial={{ scale: .8, rotate: -3 }} animate={{ scale: 1, rotate: 0 }} onClick={(e) => e.stopPropagation()}>
              <div className="ph"><PhotoArt p={open.p} i={open.i} big /></div>
              <div className="cap">{captionFor(open.p, open.i)}</div>
              {open.p.date && <small>{open.p.date}</small>}
              {open.p.note && <p>{open.p.note}</p>}
              <button className="btn" style={{ marginTop: 10 }} onClick={() => setOpen(null)}>Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

export function Letters() {
  const [open, setOpen] = useState(null)
  const [opening, setOpening] = useState(null)
  return (
    <section id="letters" className="sec">
      <h2>Open When...</h2>
      <p className="sub">Seven little letters, for seven kinds of moments.</p>
      <div className="grid">
        {cfg.letters.map((l, i) => (
          <button key={i} className={'env' + (opening === i ? ' opening' : '')} onClick={() => { setOpening(i); setTimeout(() => { setOpen(l); setOpening(null) }, 550) }}>
            <div className="env-box"><i className="flap" /><Heart size={26} /></div><span className="env-t">{l.title}</span>
          </button>
        ))}
      </div>
      <AnimatePresence>
        {open && (
          <motion.div className="lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(null)}>
            <motion.div className="letter" role="dialog" aria-label={open.title}
              initial={{ scaleY: 0, y: 80, opacity: 0 }} animate={{ scaleY: 1, y: 0, opacity: 1 }} exit={{ scaleY: 0, opacity: 0 }}
              transition={{ type: 'spring', damping: 18 }} onClick={(e) => e.stopPropagation()}>
              <button className="x" onClick={() => setOpen(null)} aria-label="Close letter"><X size={16} /></button>
              <h3>{open.title}</h3><p>{open.body}</p>
              <p style={{ marginTop: '1.2rem', fontStyle: 'italic' }}>{cfg.signOff} ❤️</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

export function Reasons() {
  const R = cfg.reasons
  const [n, setN] = useState(0)
  const done = n >= R.length
  return (
    <section id="reasons" className="sec">
      <h2>{R.length} Little Reasons Why You're Special To Me.</h2>
      <p className="sub">Tap the heart. One reason at a time.</p>
      <div style={{ textAlign: 'center' }} aria-live="polite"><b>{n}/{R.length}</b></div>
      <div className="bar" role="progressbar" aria-valuenow={n} aria-valuemax={R.length}><i style={{ width: (n / R.length) * 100 + '%' }} /></div>
      <div className="reason-box">
        <AnimatePresence mode="wait">
          {n === 0 ? <motion.p key="e" exit={{ opacity: 0 }}>Your first reason is waiting.</motion.p> : done ? (
            <motion.div key="done" className="glass reason" initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <Floaters n={30} kinds={['heart', 'petal', 'star']} top />
              <Heart size={44} fill="#f77fb2" color="#f77fb2" />
              <p>{cfg.reasonsCompleteMessage}</p>
            </motion.div>
          ) : (
            <motion.div key={n} className="glass reason" initial={{ opacity: 0, y: 24, scale: .9, rotate: -2 }} animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }} exit={{ opacity: 0, y: -20 }}>
              <b>Reason {n}</b><p>{R[n - 1]}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div style={{ textAlign: 'center' }}>
        {!done
          ? <button className="big-heart" onClick={() => setN(n + 1)} aria-label="Reveal next reason"><Heart /></button>
          : <button className="btn" onClick={() => setN(0)}><RotateCcw size={16} style={{ display: 'inline', marginRight: 6, verticalAlign: -2 }} />Read them again</button>}
      </div>
    </section>
  )
}

export function Gift() {
  const [open, setOpen] = useState(false)
  const [full, setFull] = useState(false)
  return (
    <section id="gift" className="sec" style={{ textAlign: 'center' }}>
      <h2>A Special Gift</h2>
      <p className="sub">{open ? '' : 'Tap the box.'}</p>
      <button className={'gift' + (open ? ' open' : '')} onClick={() => setOpen(true)} aria-label="Open the gift box">
        <div className="lid"><div className="rib" /><span className="bow" /></div><div className="body"><div className="rib" /></div>
      </button>
      {open && <Floaters n={36} kinds={['petal', 'heart', 'star']} top />}
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .5 }}>
            <p className="glass" style={{ padding: '1.4rem', fontFamily: 'Cormorant Garamond', fontStyle: 'italic', fontSize: '1.6rem', maxWidth: '30rem', margin: '1.5rem auto' }}>{cfg.surprise.message}</p>
            <button className="btn" onClick={() => setFull(true)}>{cfg.surprise.button}</button>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {full && (
          <motion.div className="full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Floaters n={30} top />
            <motion.div initial={{ scale: .85, y: 30 }} animate={{ scale: 1, y: 0 }} transition={{ duration: 1 }} style={{ position: 'relative', zIndex: 70 }}>
              <div className="big-heart" style={{ display: 'inline-block' }}><Heart /></div>
              <p>{cfg.surprise.final}</p>
              <button className="btn" onClick={() => setFull(false)}>Close</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

export function Countdown() {
  const target = cfg.meetingDate ? new Date(cfg.meetingDate).getTime() : NaN
  const valid = !isNaN(target)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { if (!valid) return; const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [valid])
  const diff = Math.max(0, target - now)
  const parts = [['Days', Math.floor(diff / 864e5)], ['Hours', Math.floor(diff / 36e5) % 24], ['Minutes', Math.floor(diff / 6e4) % 60], ['Seconds', Math.floor(diff / 1e3) % 60]]
  return (
    <section id="countdown" className="sec">
      <h2>Our Next Meeting</h2>
      <p className="sub">{!valid ? 'Counting down to the next moment together.' : diff === 0 ? "Today is the day. I can't wait to see you." : 'Every second brings me closer to you.'}</p>
      {valid && diff > 0 && (
        <div className="cd" role="timer">{parts.map(([l, v]) => <div key={l} className="glass"><b>{String(v).padStart(2, '0')}</b><small>{l}</small></div>)}</div>
      )}
    </section>
  )
}

export function Final({ onRestart }) {
  return (
    <section id="final" className="sec final" style={{ position: 'relative' }}>
      <Floaters n={14} kinds={['petal', 'heart']} />
      <div style={{ display: 'flex', justifyContent: 'center', gap: 14 }}><Flower size={40} /><Flower size={54} c="#d9c7ff" /><Flower size={40} /></div>
      <h2 style={{ marginBottom: '1.5rem' }}>And If I Had To Choose Again...</h2>
      <p>{cfg.finalMessage}</p>
      <p style={{ marginTop: '1.4rem' }}>With all my love,<br />{cfg.signOff} ❤️</p>
      <div style={{ textAlign: 'center', marginTop: '1.5rem' }}><div className="big-heart" style={{ display: 'inline-block' }}><Heart /></div></div>
      {onRestart && (
        <div style={{ textAlign: 'center', marginTop: '1rem' }}>
          <button className="btn" onClick={onRestart}>Watch it again from the start ↺</button>
        </div>
      )}
      <div className="foot-gap" />
    </section>
  )
}
