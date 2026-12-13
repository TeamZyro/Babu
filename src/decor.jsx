import { useEffect, useMemo, useState } from 'react'
import { Heart } from 'lucide-react'

export const Butterfly = ({ c1 = '#f9a8cb', c2 = '#d9c7ff', size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
    <g className="wing"><path d="M32 30C20 8 4 12 6 28c2 12 14 14 26 4z" fill={c1} /><path d="M32 34C22 52 10 54 12 44c1-8 10-10 20-10z" fill={c2} /></g>
    <g className="wing"><path d="M32 30C44 8 60 12 58 28c-2 12-14 14-26 4z" fill={c1} /><path d="M32 34C42 52 54 54 52 44c-1-8-10-10-20-10z" fill={c2} /></g>
    <rect x="30.5" y="22" width="3" height="24" rx="1.5" fill="#8a4a74" />
  </svg>
)

export const Flower = ({ size = 40, c = '#ffb3d3' }) => (
  <svg width={size} height={size} viewBox="-30 -30 60 60" aria-hidden="true">
    {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx="0" cy="-12" rx="8" ry="13" fill={c} opacity=".92" transform={`rotate(${a})`} />)}
    <circle r="6" fill="#ffe27a" />
  </svg>
)

export function Fliers({ n = 4 }) {
  const pal = [['#f9a8cb', '#d9c7ff'], ['#c9b3ff', '#ffd1e6'], ['#ffb3d3', '#fff']]
  const a = useMemo(() => Array.from({ length: n }, (_, i) => ({ i, t: 8 + Math.random() * 70, d: 26 + Math.random() * 16, s: Math.random() * 30, p: pal[i % 3] })), [n])
  return (
    <div className="floaters" aria-hidden="true">
      {a.map((o) => <span key={o.i} className="fly" style={{ top: o.t + '%', animationDuration: o.d + 's', animationDelay: '-' + o.s + 's' }}><Butterfly c1={o.p[0]} c2={o.p[1]} /></span>)}
    </div>
  )
}

export function Starfield() {
  const s = useMemo(() => Array.from({ length: 55 }, (_, i) => ({ i, x: Math.random() * 100, y: Math.random() * 100, z: 2 + Math.random() * 3, d: 2 + Math.random() * 4 })), [])
  return (
    <div className="floaters" aria-hidden="true">
      <div className="aurora" />
      {s.map((o) => <i key={o.i} className="dot" style={{ left: o.x + '%', top: o.y + '%', width: o.z, height: o.z, animationDuration: o.d + 's', animationDelay: '-' + o.d * Math.random() + 's' }} />)}
    </div>
  )
}

export const Divider = () => (
  <div className="divider" aria-hidden="true"><Flower size={26} c="#d9c7ff" /><Heart size={16} fill="#f77fb2" color="#f77fb2" /><Flower size={34} /><Heart size={16} fill="#f77fb2" color="#f77fb2" /><Flower size={26} c="#d9c7ff" /></div>
)

export function TapHearts() {
  const [a, setA] = useState([])
  useEffect(() => {
    const f = (e) => {
      const id = Math.random()
      setA((x) => [...x.slice(-10), { id, x: e.clientX, y: e.clientY }])
      setTimeout(() => setA((x) => x.filter((o) => o.id !== id)), 900)
    }
    window.addEventListener('pointerdown', f)
    return () => window.removeEventListener('pointerdown', f)
  }, [])
  return <div className="floaters taps" aria-hidden="true">{a.map((o) => <span key={o.id} className="tap" style={{ left: o.x, top: o.y }}>♥</span>)}</div>
}
