import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

// Pretty fallback art used while cfg.photos[].src is still empty,
// so every scratch reveal / museum frame looks lovely even before
// real photos are added in src/config.js.
export const ART = [
  { emoji: '🌸', title: 'Our First Smile', g: ['#ffd1e6', '#ff9fc8', '#c59bff'] },
  { emoji: '💌', title: 'A Little Love Note', g: ['#ffe9c9', '#ffb3d3', '#f77fb2'] },
  { emoji: '🌙', title: 'Under The Same Moon', g: ['#d9c7ff', '#9b8cf2', '#5b4a9e'] },
  { emoji: '🦋', title: 'Butterflies, Always', g: ['#c9f2e4', '#a8d8ff', '#c59bff'] },
  { emoji: '☕', title: 'Tea & You', g: ['#ffe4c9', '#ffb98a', '#e0789a'] },
  { emoji: '💖', title: 'Forever Yours', g: ['#ffd6e8', '#f77fb2', '#a855f7'] },
  { emoji: '🌹', title: 'A Rose For You', g: ['#ffd9d9', '#ff8fa3', '#c9184a'] },
  { emoji: '✨', title: 'You Are My Star', g: ['#fff3c9', '#ffd166', '#f77fb2'] },
]
export const artFor = (i) => ART[i % ART.length]
export const captionFor = (p, i) =>
  p && p.caption && p.caption !== 'Add your caption' ? p.caption : artFor(i).title

export function PhotoArt({ p, i, big = false }) {
  const a = artFor(i)
  if (p && p.src) return <img src={p.src} alt={captionFor(p, i)} loading="lazy" />
  return (
    <div
      className="photo-art"
      style={{ background: `linear-gradient(150deg, ${a.g[0]}, ${a.g[1]} 55%, ${a.g[2]})` }}
      aria-label={a.title}
    >
      <span className="pa-stars" aria-hidden="true">✦ · ✦ · ✦</span>
      <span className="pa-emoji" style={{ fontSize: big ? '5.2rem' : '3.4rem' }} aria-hidden="true">{a.emoji}</span>
      <span className="pa-heart" aria-hidden="true">♥</span>
      <span className="pa-title">{a.title}</span>
    </div>
  )
}

// Scratch-card: photo underneath, metallic pink cover on a canvas.
// Scratch with finger/mouse; at ~45% cleared it auto-reveals fully.
export function ScratchCard({ p, i, onReveal, onOpen }) {
  const wrapRef = useRef(null)
  const canvasRef = useRef(null)
  const drawing = useRef(false)
  const last = useRef(null)
  const checks = useRef(0)
  const [revealed, setRevealed] = useState(false)
  const [pct, setPct] = useState(0)
  const [burst, setBurst] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const paint = () => {
      const r = wrap.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(2, Math.round(r.width * dpr))
      canvas.height = Math.max(2, Math.round(r.height * dpr))
      const ctx = canvas.getContext('2d')
      ctx.scale(dpr, dpr)
      const g = ctx.createLinearGradient(0, 0, r.width, r.height)
      g.addColorStop(0, '#f6c6dd'); g.addColorStop(0.35, '#e8a7c8')
      g.addColorStop(0.55, '#f9dce9'); g.addColorStop(0.8, '#d9a7e8'); g.addColorStop(1, '#f2b8d4')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, r.width, r.height)
      // sparkle flecks
      ctx.fillStyle = 'rgba(255,255,255,.55)'
      for (let k = 0; k < 90; k++) {
        ctx.beginPath()
        ctx.arc(Math.random() * r.width, Math.random() * r.height, Math.random() * 1.8 + 0.4, 0, 7)
        ctx.fill()
      }
      ctx.textAlign = 'center'
      ctx.fillStyle = '#8a3a68'
      ctx.font = `700 ${Math.max(15, r.width * 0.085)}px Nunito, sans-serif`
      ctx.fillText('Scratch here ❤️', r.width / 2, r.height / 2 - 4)
      ctx.font = `600 ${Math.max(11, r.width * 0.062)}px Nunito, sans-serif`
      ctx.fillStyle = 'rgba(138,58,104,.75)'
      ctx.fillText('move your finger 💖', r.width / 2, r.height / 2 + Math.max(18, r.width * 0.1))
      ctx.font = `${Math.max(20, r.width * 0.13)}px serif`
      ctx.fillText('💝', r.width / 2, r.height / 2 - Math.max(34, r.width * 0.19))
    }
    paint()
    // repaint only before any scratching happened (rotation etc.)
    const onResize = () => { if (!drawing.current && checks.current === 0) paint() }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const reveal = () => {
    if (revealed) return
    setRevealed(true)
    setPct(100)
    setBurst(true)
    setTimeout(() => setBurst(false), 1600)
    if (onReveal) onReveal(i)
  }

  const measure = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    // downscale-sample alpha to estimate cleared %
    const s = 48
    const off = document.createElement('canvas')
    off.width = s; off.height = s
    const octx = off.getContext('2d', { willReadFrequently: true })
    octx.drawImage(canvas, 0, 0, s, s)
    const data = octx.getImageData(0, 0, s, s).data
    let clear = 0
    for (let k = 3; k < data.length; k += 4) if (data[k] < 40) clear++
    const p = Math.round((clear / (s * s)) * 100)
    setPct(p)
    if (p >= 45) reveal()
  }

  const pos = (e) => {
    const r = canvasRef.current.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width }
  }
  const stroke = (e) => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const p = pos(e)
    ctx.save()
    ctx.scale(dpr, dpr)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.lineWidth = Math.max(34, p.w * 0.17)
    ctx.beginPath()
    if (last.current) { ctx.moveTo(last.current.x, last.current.y); ctx.lineTo(p.x, p.y) }
    else { ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + 0.1, p.y + 0.1) }
    ctx.stroke()
    ctx.restore()
    last.current = p
    if (++checks.current % 6 === 0) measure()
  }

  const handlers = revealed ? {} : {
    onPointerDown: (e) => {
      drawing.current = true
      last.current = null
      e.currentTarget.setPointerCapture(e.pointerId)
      stroke(e)
    },
    onPointerMove: (e) => { if (drawing.current) stroke(e) },
    onPointerUp: () => { drawing.current = false; last.current = null; measure() },
    onPointerCancel: () => { drawing.current = false; last.current = null },
  }

  return (
    <div
      className={'polaroid scratch-card' + (revealed ? ' revealed' : '')}
      style={{ '--r': (i % 2 ? 2.5 : -2.5) + 'deg' }}
    >
      <div className="ph scratch-wrap" ref={wrapRef}>
        <PhotoArt p={p} i={i} />
        {!revealed && (
          <canvas
            ref={canvasRef}
            className="scratch-canvas"
            aria-label={`Scratch card ${i + 1}: scratch to reveal`}
            {...handlers}
          />
        )}
        {burst && (
          <span className="scratch-burst" aria-hidden="true">
            {['💖', '✨', '💗', '🌸', '💕', '✨'].map((c, k) => (
              <i key={k} style={{ '--a': (k * 60) + 'deg' }}>{c}</i>
            ))}
          </span>
        )}
        {revealed && onOpen && (
          <button className="scratch-open" onClick={() => onOpen(p, i)} aria-label={'View larger photo: ' + captionFor(p, i)} />
        )}
      </div>
      <div className="cap">{revealed ? captionFor(p, i) : 'A surprise is hidden here…'}</div>
      {!revealed && pct > 0 && <div className="scratch-pct">{pct}% scratched</div>}
    </div>
  )
}

export function RevealAllNote({ done, total }) {
  return (
    <motion.p className="sub" style={{ marginTop: '1.2rem' }} aria-live="polite"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      {done >= total
        ? 'All the memories are revealed! 💖 Now tap Next.'
        : `${done}/${total} memories revealed — scratch the rest too.`}
    </motion.p>
  )
}
