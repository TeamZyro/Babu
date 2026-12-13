import { useEffect, useRef, useState } from 'react'
import { Play, Pause, SkipBack, SkipForward, Volume2, Music } from 'lucide-react'

export function useMusic(tracks) {
  const ref = useRef(null)
  const [i, setI] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [t, setT] = useState(0)
  const [dur, setDur] = useState(0)
  const [vol, setVol] = useState(0.7)
  const has = tracks.length > 0
  useEffect(() => { if (ref.current) ref.current.volume = vol }, [vol])
  useEffect(() => { if (playing && ref.current) ref.current.play().catch(() => setPlaying(false)) }, [i])
  const toggle = () => {
    const a = ref.current
    if (!a) return
    if (a.paused) a.play().catch(() => {})
    else a.pause()
  }
  const go = (d) => setI((x) => (x + d + tracks.length) % tracks.length)
  const seek = (v) => { if (ref.current) ref.current.currentTime = v }
  const audio = has ? (
    <audio ref={ref} src={tracks[i].src} preload="none" loop={tracks.length === 1}
      onTimeUpdate={(e) => setT(e.target.currentTime)}
      onLoadedMetadata={(e) => setDur(e.target.duration)}
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => go(1)} />
  ) : null
  return { has, track: tracks[i], playing, toggle, go, seek, t, dur, vol, setVol, audio }
}

const fmt = (s) => (isFinite(s) ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '0:00')

export function Player({ m }) {
  return (
    <div className="player glass" role="region" aria-label="Music player">
      {m.audio}
      <div className="art">{m.has && m.track.art ? <img src={m.track.art} alt="" /> : <Music size={20} />}</div>
      <div className="info">
        <b>{m.has ? m.track.title : 'Our playlist'}</b>
        <span>{m.has ? m.track.artist : 'Add songs in src/config.js'}</span>
      </div>
      <button className="ctl" disabled={!m.has} onClick={() => m.go(-1)} aria-label="Previous song"><SkipBack size={20} /></button>
      <button className="ctl" disabled={!m.has} onClick={m.toggle} aria-label={m.playing ? 'Pause' : 'Play'}>{m.playing ? <Pause size={26} /> : <Play size={26} />}</button>
      <button className="ctl" disabled={!m.has} onClick={() => m.go(1)} aria-label="Next song"><SkipForward size={20} /></button>
      <Volume2 size={18} aria-hidden />
      <input className="vol" type="range" min="0" max="1" step="0.05" value={m.vol} onChange={(e) => m.setVol(+e.target.value)} aria-label="Volume" />
      <div className="prog" style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12 }}>
        <span>{fmt(m.t)}</span>
        <input style={{ flex: 1 }} type="range" min="0" max={m.dur || 1} step="1" value={m.t} disabled={!m.has} onChange={(e) => m.seek(+e.target.value)} aria-label="Song progress" />
        <span>{fmt(m.dur)}</span>
      </div>
    </div>
  )
}
