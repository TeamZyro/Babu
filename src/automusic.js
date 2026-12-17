// Autoplay background music, generated live with WebAudio — no audio files,
// no CDN, no player UI. The creator picks a preset; the recipient's link
// starts it automatically on their first interaction (key submit / tap),
// which is the earliest moment browsers allow sound.

export const MUSIC_PRESETS = [
  { id: 'piano', label: '🎹 Soft Piano', desc: 'Halki romantic piano dhun' },
  { id: 'musicbox', label: '🎵 Music Box', desc: 'Chhoti ghanti jaisi meethi dhun' },
  { id: 'violin', label: '🎻 Violin', desc: 'Dheemi, dil ko chhune wali' },
  { id: 'lofi', label: '🌙 Lo-fi', desc: 'Warm aur sukoon bhari' },
  { id: 'none', label: '🔇 Koi music nahi', desc: 'Bilkul shanti' },
]
export const MUSIC_IDS = MUSIC_PRESETS.map((p) => p.id)

// C – Am – F – G, the classic romantic progression (MIDI notes).
const CHORDS = [
  [48, 60, 64, 67], // C
  [45, 57, 60, 64], // Am
  [41, 53, 57, 60], // F
  [43, 55, 59, 62], // G
]
// Gentle melody over the 4 bars, 8 steps (eighth notes) per bar. 0 = rest.
const MELODY = [
  76, 0, 74, 72, 0, 74, 0, 0,
  72, 0, 69, 0, 72, 0, 0, 0,
  69, 0, 72, 74, 0, 72, 0, 0,
  71, 0, 74, 0, 79, 0, 74, 0,
]
const TEMPO = { piano: 76, musicbox: 84, violin: 64, lofi: 68 } // BPM, quarter notes

let ctx = null
let master = null
let timer = null
let noiseNode = null
let step = 0
let nextTime = 0
let currentPreset = null
let uploadAudio = null
let uploadFade = null
let userPaused = false // recipient ne toggle se band kiya hai
let lastStart = null // { type:'preset', preset } | { type:'upload', dataUrl, fallbackPreset }

const freq = (midi) => 440 * Math.pow(2, (midi - 69) / 12)

function ensureCtx() {
  if (ctx) return ctx
  const AC = window.AudioContext || window.webkitAudioContext
  if (!AC) return null
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = 0
  // A touch of generated reverb-ish space via feedback delay, kept subtle.
  const delay = ctx.createDelay(1)
  delay.delayTime.value = 0.28
  const fb = ctx.createGain(); fb.gain.value = 0.25
  const wet = ctx.createGain(); wet.gain.value = 0.18
  master.connect(ctx.destination)
  master.connect(delay); delay.connect(fb); fb.connect(delay)
  delay.connect(wet); wet.connect(ctx.destination)
  return ctx
}

function tone({ midi, time, dur, type = 'sine', gain = 0.15, attack = 0.01, release = null, cutoff = null }) {
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.value = freq(midi)
  const g = ctx.createGain()
  const rel = release ?? Math.min(dur, 1.4)
  g.gain.setValueAtTime(0, time)
  g.gain.linearRampToValueAtTime(gain, time + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(dur, attack + rel))
  let node = osc
  if (cutoff) {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'; f.frequency.value = cutoff
    osc.connect(f); node = f
  }
  node.connect(g); g.connect(master)
  osc.start(time)
  osc.stop(time + Math.max(dur, attack + rel) + 0.1)
}

function scheduleStep(s, time, preset, stepDur) {
  const bar = Math.floor(s / 8) % 4
  const inBar = s % 8
  const chord = CHORDS[bar]
  const mel = MELODY[s % 32]

  if (preset === 'piano') {
    // Soft arpeggio: root on beat, chord tones rolling.
    if (inBar === 0) tone({ midi: chord[0] + 12, time, dur: stepDur * 6, type: 'triangle', gain: 0.10 })
    const arp = [1, 2, 3, 2][inBar % 4]
    if (inBar % 2 === 0) tone({ midi: chord[arp] + 12, time, dur: stepDur * 3, type: 'triangle', gain: 0.055 })
    if (mel) tone({ midi: mel, time, dur: stepDur * 3.5, type: 'sine', gain: 0.085 })
  } else if (preset === 'musicbox') {
    if (inBar === 0) tone({ midi: chord[0] + 24, time, dur: 2.2, type: 'sine', gain: 0.045, release: 2.2 })
    if (mel) {
      tone({ midi: mel + 12, time, dur: 1.8, type: 'sine', gain: 0.075, release: 1.8 })
      tone({ midi: mel + 24, time, dur: 0.9, type: 'sine', gain: 0.018, release: 0.9 })
    }
  } else if (preset === 'violin') {
    // Warm pad at bar start + slow legato melody.
    if (inBar === 0) {
      for (const n of chord.slice(1)) {
        tone({ midi: n, time, dur: stepDur * 8.5, type: 'sawtooth', gain: 0.016, attack: stepDur * 2, cutoff: 850 })
      }
      tone({ midi: chord[0] + 12, time, dur: stepDur * 8.5, type: 'triangle', gain: 0.05, attack: stepDur })
    }
    if (mel && inBar % 2 === 0) {
      tone({ midi: mel, time, dur: stepDur * 3.4, type: 'sawtooth', gain: 0.038, attack: stepDur * 0.8, cutoff: 1400 })
    }
  } else if (preset === 'lofi') {
    if (inBar === 0 || inBar === 4) {
      for (const n of chord.slice(1)) {
        tone({ midi: n, time, dur: stepDur * 4.2, type: 'triangle', gain: 0.045, attack: 0.05, cutoff: 1200 })
      }
      tone({ midi: chord[0] + 12, time, dur: stepDur * 4, type: 'sine', gain: 0.085 })
    }
    if (mel && inBar % 2 === 0) {
      tone({ midi: mel - 12, time, dur: stepDur * 3, type: 'sine', gain: 0.06, cutoff: 1600 })
    }
  }
}

function startNoise() {
  // Very soft vinyl crackle for lo-fi.
  const len = ctx.sampleRate * 2
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < 0.002 ? 0.5 : 0.015)
  const src = ctx.createBufferSource()
  src.buffer = buf; src.loop = true
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3800
  const g = ctx.createGain(); g.gain.value = 0.012
  src.connect(f); f.connect(g); g.connect(master)
  src.start()
  noiseNode = src
}

function publishState() {
  if (typeof window !== 'undefined') {
    window.__babuMusic = {
      preset: currentPreset,
      playing: !!timer || !!(uploadAudio && !uploadAudio.paused),
      paused: userPaused,
      uploadPaused: uploadAudio ? uploadAudio.paused : null,
      ctxState: ctx ? ctx.state : 'none',
    }
  }
}

function stopUpload() {
  if (uploadFade) { clearInterval(uploadFade); uploadFade = null }
  if (uploadAudio) {
    try { uploadAudio.pause(); uploadAudio.removeAttribute('src'); uploadAudio.load() } catch { /* ignore */ }
    uploadAudio = null
  }
}

function fadeInUpload(audio) {
  if (uploadFade) clearInterval(uploadFade)
  uploadFade = setInterval(() => {
    audio.volume = Math.min(0.7, audio.volume + 0.05)
    if (audio.volume >= 0.7) { clearInterval(uploadFade); uploadFade = null }
  }, 120)
}

// Creator-uploaded music file (data URL). Loops at gentle volume with a
// fade-in. If it cannot play, falls back to the chosen synth preset.
export function startUploadMusic(dataUrl, fallbackPreset = 'piano') {
  if (!dataUrl) return startMusic(fallbackPreset)
  userPaused = false
  lastStart = { type: 'upload', dataUrl, fallbackPreset }
  if (uploadAudio && currentPreset === 'upload' && !uploadAudio.paused) {
    publishState()
    return true
  }
  stopMusic()
  currentPreset = 'upload'
  const audio = new Audio(dataUrl)
  audio.loop = true
  audio.preload = 'auto'
  audio.volume = 0
  uploadAudio = audio
  let fellBack = false
  const fallback = () => {
    if (fellBack) return
    fellBack = true
    stopUpload()
    if (fallbackPreset && fallbackPreset !== 'none') startMusic(fallbackPreset)
    else { currentPreset = 'none'; publishState() }
  }
  audio.addEventListener('error', fallback)
  audio.play().then(() => { fadeInUpload(audio); publishState() }).catch(fallback)
  publishState()
  return true
}

export function startMusic(preset) {
  if (preset && preset !== 'none' && MUSIC_IDS.includes(preset)) {
    userPaused = false
    lastStart = { type: 'preset', preset }
  }
  if (!preset || preset === 'none' || !MUSIC_IDS.includes(preset)) {
    stopMusic()
    currentPreset = preset === 'none' ? 'none' : currentPreset
    publishState()
    return false
  }
  if (timer && currentPreset === preset) {
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {})
    publishState()
    return true
  }
  stopMusic()
  if (!ensureCtx()) return false
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  currentPreset = preset
  const stepDur = 60 / (TEMPO[preset] || 76) / 2 // eighth notes
  step = 0
  nextTime = ctx.currentTime + 0.08
  master.gain.cancelScheduledValues(ctx.currentTime)
  master.gain.setValueAtTime(master.gain.value, ctx.currentTime)
  master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 1.6)
  if (preset === 'lofi') startNoise()
  const tick = () => {
    while (nextTime < ctx.currentTime + 0.35) {
      scheduleStep(step, nextTime, preset, stepDur)
      step += 1
      nextTime += stepDur
    }
  }
  tick()
  timer = setInterval(tick, 110)
  publishState()
  return true
}

export function stopMusic() {
  stopUpload()
  if (timer) { clearInterval(timer); timer = null }
  if (noiseNode) { try { noiseNode.stop() } catch { /* already stopped */ } noiseNode = null }
  if (ctx && master) {
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime)
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4)
  }
  publishState()
}

export function isMusicPlaying() {
  return !!timer || !!(uploadAudio && !uploadAudio.paused)
}

// Music on/off toggle (recipient ke liye). Pause par upload element zinda
// rehta hai taaki resume wahi se chale; synth timer ruk jata hai aur
// resume par preset phir se shuru hota hai.
export function pauseMusic() {
  userPaused = true
  if (uploadFade) { clearInterval(uploadFade); uploadFade = null }
  if (uploadAudio) { try { uploadAudio.pause() } catch { /* ignore */ } }
  if (timer) { clearInterval(timer); timer = null }
  if (noiseNode) { try { noiseNode.stop() } catch { /* already stopped */ } noiseNode = null }
  if (ctx && master) {
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime)
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3)
  }
  publishState()
  return false
}

export function resumeMusic() {
  userPaused = false
  if (uploadAudio && currentPreset === 'upload') {
    uploadAudio.play().then(() => { fadeInUpload(uploadAudio); publishState() }).catch(() => publishState())
    publishState()
    return true
  }
  if (lastStart?.type === 'upload') return startUploadMusic(lastStart.dataUrl, lastStart.fallbackPreset)
  if (lastStart?.type === 'preset') return startMusic(lastStart.preset)
  publishState()
  return false
}

export function toggleMusic() {
  return isMusicPlaying() ? pauseMusic() : resumeMusic()
}
