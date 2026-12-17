import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { motion } from 'framer-motion'
import cfg, { companionDisplayName } from './config'
import { artFor, captionFor } from './scratch'

// ============================================================
// 3D Love Museum — walk around with your companion, look at the
// framed memories on the walls, then propose under the heart arch.
// Player picks Male/Female; the companion is the opposite.
// ============================================================

const LINES = [
  'Wah… ye wali yaad kitni pyaari hai 💖',
  'Dekho, ye frame kitna sundar lag raha hai!',
  'Tumhare saath ghumna hi sabse best hai 🥰',
  'Ye pal hum kabhi nahi bhoolenge…',
  'Har photo me sirf tum hi dikhte ho ❤️',
  'Aage aur rooms hain, chalo dekhte hain!',
]
const ROOMS = [
  { id: 'lobby', label: '🏛️ Entrance Lobby', zMin: 34, line: 'Welcome! Ye museum sirf tumhare liye banaya hai 💖' },
  { id: 'gallery', label: '📸 Photo Gallery', zMin: 12, line: 'Ye hamari yaadon wali gallery hai 📸' },
  { id: 'letters', label: '💌 Letters Room', zMin: -10, line: 'Yahan mere letters lage hain, padho na 💌' },
  { id: 'garden', label: '🌸 Love Garden', zMin: -32, line: 'Garden kitna sundar hai na? 🌸' },
  { id: 'propose', label: '💍 Propose Hall', zMin: -999, line: 'Bas thoda aur… dil wala arch aa gaya 💍' },
]
const roomAt = (z) => ROOMS.find((r) => z >= r.zMin) || ROOMS[ROOMS.length - 1]
const NO_LABELS = ['No', 'Pakka? 🥺', 'Soch lo phir se', 'Dil todna hai? 💔', 'Itni jaldi No?', 'Yes hi dabao na', 'No gayab ho raha hai…', 'Last chance!', 'no']
const PLEAD_LINES = [
  'Arey, No kyun? 🥺 Ek baar phir soch lo na…',
  'Pakka wala pakka? Mera dil ruk gaya tha 💔',
  'Button bhi bhaag raha hai, matlab Yes hi sahi hai 😄',
  'Itni mehnat se museum banaya hai tumhare liye…',
  'Dekho, Yes wala button kitna bada ho gaya hai ❤️',
  'No to gayab hi ho raha hai, Yes dabao na!',
  'Bas ek Yes, phir hamesha ke liye hum 💍',
  'Ab to No bhi Yes banne wala hai 🤭',
]

function heartGeometry(size = 1) {
  const s = new THREE.Shape()
  const x = 0, y = 0
  s.moveTo(x, y + size * 0.35)
  s.bezierCurveTo(x, y + size * 0.55, x - size * 0.5, y + size * 0.55, x - size * 0.5, y + size * 0.2)
  s.bezierCurveTo(x - size * 0.5, y - size * 0.15, x, y - size * 0.35, x, y - size * 0.55)
  s.bezierCurveTo(x, y - size * 0.35, x + size * 0.5, y - size * 0.15, x + size * 0.5, y + size * 0.2)
  s.bezierCurveTo(x + size * 0.5, y + size * 0.55, x, y + size * 0.55, x, y + size * 0.35)
  return new THREE.ExtrudeGeometry(s, {
    depth: size * 0.22, bevelEnabled: true, bevelThickness: size * 0.05,
    bevelSize: size * 0.05, bevelSegments: 2, curveSegments: 24,
  })
}

function artTexture(photo, i) {
  const a = artFor(i)
  const c = document.createElement('canvas')
  c.width = 512; c.height = 640
  const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 0, 512, 640)
  g.addColorStop(0, a.g[0]); g.addColorStop(0.55, a.g[1]); g.addColorStop(1, a.g[2])
  x.fillStyle = g; x.fillRect(0, 0, 512, 640)
  x.fillStyle = 'rgba(255,255,255,.8)'
  for (let k = 0; k < 60; k++) {
    x.beginPath(); x.arc(Math.random() * 512, Math.random() * 640, Math.random() * 2.4 + 0.6, 0, 7); x.fill()
  }
  x.textAlign = 'center'
  x.font = '190px serif'
  x.fillText(a.emoji, 256, 330)
  x.font = '64px serif'; x.fillStyle = 'rgba(255,255,255,.95)'
  x.fillText('♥', 256, 440)
  x.font = 'italic 600 44px Georgia, serif'
  x.fillStyle = '#fff'
  x.shadowColor = 'rgba(90,20,60,.55)'; x.shadowBlur = 12
  const title = captionFor(photo, i)
  const words = title.split(' ')
  let line = '', ly = 530
  for (const w of words) {
    if ((line + ' ' + w).trim().length > 20) { x.fillText(line.trim(), 256, ly); ly += 52; line = w }
    else line += ' ' + w
  }
  x.fillText(line.trim(), 256, ly)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function bannerTexture(title = 'Forever Yours', sub = '♥  ♥  ♥') {
  const c = document.createElement('canvas')
  c.width = 1024; c.height = 256
  const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 0, 1024, 0)
  g.addColorStop(0, '#7a1f4d'); g.addColorStop(0.5, '#c2437f'); g.addColorStop(1, '#7a1f4d')
  x.fillStyle = g; x.fillRect(0, 0, 1024, 256)
  x.strokeStyle = '#ffd98a'; x.lineWidth = 8; x.strokeRect(18, 18, 988, 220)
  x.textAlign = 'center'
  x.fillStyle = '#fff'
  x.font = 'italic 600 92px Georgia, serif'
  x.fillText(title, 512, 128)
  x.font = '52px serif'; x.fillStyle = '#ffd98a'
  x.fillText(sub, 512, 205)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function floorTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const x = c.getContext('2d')
  const cols = ['#f5f2ec', '#ece8e0']
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const g = x.createLinearGradient(i * 256, j * 256, i * 256 + 256, j * 256 + 256)
    g.addColorStop(0, cols[(i + j) % 2]); g.addColorStop(1, cols[(i + j + 1) % 2])
    x.fillStyle = g
    x.fillRect(i * 256, j * 256, 256, 256)
  }
  // marble veins
  x.lineCap = 'round'
  for (let k = 0; k < 26; k++) {
    x.strokeStyle = `rgba(${150 + Math.random() * 40},${140 + Math.random() * 30},${125 + Math.random() * 25},${0.10 + Math.random() * 0.16})`
    x.lineWidth = 0.8 + Math.random() * 2.2
    x.beginPath()
    let px = Math.random() * 512, py = Math.random() * 512
    x.moveTo(px, py)
    for (let seg = 0; seg < 5; seg++) {
      px += (Math.random() - 0.5) * 150; py += (Math.random() - 0.5) * 150
      x.lineTo(px, py)
    }
    x.stroke()
  }
  // soft sheen streaks baked in (polished stone feel)
  for (let k = 0; k < 7; k++) {
    const gx = Math.random() * 512
    const g = x.createLinearGradient(gx, 0, gx + 90, 512)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(0.5, 'rgba(255,252,240,.20)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g; x.fillRect(gx, 0, 90, 512)
  }
  x.strokeStyle = 'rgba(150,142,130,.65)'; x.lineWidth = 4
  x.strokeRect(0, 0, 512, 512); x.beginPath()
  x.moveTo(256, 0); x.lineTo(256, 512); x.moveTo(0, 256); x.lineTo(512, 256); x.stroke()
  x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = 1.5
  x.beginPath(); x.moveTo(4, 0); x.lineTo(4, 512); x.moveTo(260, 0); x.lineTo(260, 512); x.stroke()
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(4, 14)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

const _matCache = new Map()
const mat = (color, opts = {}) => {
  if (!opts.map) {
    const key = [color, opts.roughness ?? 0.72, opts.metalness ?? 0.04,
      opts.emissive ?? 0, opts.emissiveIntensity ?? 1, opts.transparent ? 1 : 0,
      opts.opacity ?? 1, opts.side ?? 0, opts.envMapIntensity ?? 0.55].join('|')
    if (_matCache.has(key)) return _matCache.get(key)
    const m = new THREE.MeshStandardMaterial({
      color, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.55, ...opts,
    })
    _matCache.set(key, m)
    return m
  }
  return new THREE.MeshStandardMaterial({
    color, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.55, ...opts,
  })
}

// ---- procedural canvas textures (fabric / hair / wall / glow) ----
function makeTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(rx, ry)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
const fabricTexture = (base, dark, light) => makeTex(256, 256, (x) => {
  x.fillStyle = base; x.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 256; i += 3) {
    x.fillStyle = i % 6 ? dark : light
    x.globalAlpha = 0.16; x.fillRect(i, 0, 1.4, 256)
    x.globalAlpha = 0.12; x.fillRect(0, i, 256, 1.4)
  }
  x.globalAlpha = 1
  for (let k = 0; k < 900; k++) {
    x.fillStyle = Math.random() > 0.5 ? dark : light
    x.globalAlpha = 0.10
    x.fillRect(Math.random() * 256, Math.random() * 256, 2, 1)
  }
  x.globalAlpha = 1
}, 3, 3)
const hairTexture = (base, shine, deep) => makeTex(256, 256, (x) => {
  x.fillStyle = base; x.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 340; i++) {
    const sx = Math.random() * 256
    x.strokeStyle = [shine, deep, base][i % 3]
    x.globalAlpha = 0.35 + Math.random() * 0.4
    x.lineWidth = 0.8 + Math.random() * 1.8
    x.beginPath(); x.moveTo(sx, -6)
    x.bezierCurveTo(sx + (Math.random() - 0.5) * 26, 80, sx + (Math.random() - 0.5) * 26, 170, sx + (Math.random() - 0.5) * 16, 262)
    x.stroke()
  }
  x.globalAlpha = 1
}, 2, 2)
const wallTexture = () => makeTex(512, 512, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#efece5'); g.addColorStop(1, '#e4e0d7')
  x.fillStyle = g; x.fillRect(0, 0, 512, 512)
  for (let k = 0; k < 5200; k++) {
    x.fillStyle = Math.random() > 0.5 ? 'rgba(190,182,168,.20)' : 'rgba(255,255,255,.25)'
    x.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6)
  }
  // subtle wall panelling
  x.strokeStyle = 'rgba(175,166,150,.5)'; x.lineWidth = 3
  x.strokeRect(36, 36, 440, 440)
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1.5
  x.strokeRect(44, 44, 424, 424)
}, 6, 2)
let _glowTex = null
const glowTexture = () => {
  if (_glowTex) return _glowTex
  _glowTex = makeTex(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 2, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,240,200,1)')
    g.addColorStop(0.35, 'rgba(255,205,130,.55)')
    g.addColorStop(1, 'rgba(255,190,110,0)')
    x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  })
  _glowTex.wrapS = _glowTex.wrapT = THREE.ClampToEdgeWrapping
  return _glowTex
}
const glassTexture = () => makeTex(256, 320, (x) => {
  x.clearRect(0, 0, 256, 320)
  const g = x.createLinearGradient(0, 0, 256, 320)
  g.addColorStop(0, 'rgba(255,255,255,.34)')
  g.addColorStop(0.28, 'rgba(255,255,255,.05)')
  g.addColorStop(0.52, 'rgba(255,255,255,.22)')
  g.addColorStop(0.75, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 256, 320)
})
const shadowTexture = () => makeTex(256, 256, (x) => {
  const g = x.createRadialGradient(128, 128, 6, 128, 128, 128)
  g.addColorStop(0, 'rgba(30,22,28,.62)')
  g.addColorStop(0.55, 'rgba(30,22,28,.30)')
  g.addColorStop(1, 'rgba(30,22,28,0)')
  x.fillStyle = g; x.fillRect(0, 0, 256, 256)
})
const poolTexture = () => makeTex(256, 256, (x) => {
  const g = x.createRadialGradient(128, 128, 8, 128, 128, 128)
  g.addColorStop(0, 'rgba(255,226,170,.85)')
  g.addColorStop(0.6, 'rgba(255,205,140,.32)')
  g.addColorStop(1, 'rgba(255,200,130,0)')
  x.fillStyle = g; x.fillRect(0, 0, 256, 256)
})

function collectionPlaqueTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512
  const x = c.getContext('2d')
  x.fillStyle = '#101013'; x.fillRect(0, 0, 1024, 512)
  x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 3; x.strokeRect(20, 20, 984, 472)
  x.textAlign = 'center'
  x.fillStyle = '#b9b3a8'; x.font = '600 34px Georgia, serif'
  x.fillText('A  P E R M A N E N T  C O L L E C T I O N', 512, 92)
  x.fillStyle = '#ffffff'; x.font = 'italic 600 84px Georgia, serif'
  x.fillText('For ' + (cfg.name || 'You'), 512, 200, 920)
  x.font = 'italic 42px Georgia, serif'; x.fillStyle = '#d8d2c8'
  x.fillText('Every cold day felt warm with you.', 512, 292, 920)
  x.fillText('This museum is yours.', 512, 352, 920)
  x.font = 'italic 600 46px Georgia, serif'; x.fillStyle = '#ffffff'
  x.fillText('Love, ' + companionDisplayName(), 512, 448, 920)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

const SCREEN_PLEAD = [
  '', 'baby... the other button 👀', 'i made you a whole museum 🥺',
  "okay now you're doing it on purpose 😂", 'dil todna hai kya? 💔',
  'Yes wala button dekho kitna bada hai ❤️', 'No gayab ho raha hai…',
  'bas ek Yes, phir hamesha hum 💍', 'ab to cat bhi ro rahi hai 🥺',
]
// Big screen states like the video: ask -> sadder cat + pleading line +
// growing Yes pill on every No; forever -> happy cat.
function drawBigScreen(c, mode = 'ask', noCount = 0) {
  const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 0, 1280, 640)
  g.addColorStop(0, '#fdfcf9'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, '#f6f2ec')
  x.fillStyle = g; x.fillRect(0, 0, 1280, 640)
  const sad = mode === 'ask' ? Math.min(1, noCount / 4) : 0
  const happy = mode === 'forever'
  // cute cat (whole body, holding a heart)
  const cx = 640, cy = happy ? 215 : 185
  x.fillStyle = '#fff7ee'; x.strokeStyle = '#cbb8a8'; x.lineWidth = 5
  ;[-1, 1].forEach((sx) => { // ears (droop when sad)
    const droop = sad * 26
    x.beginPath()
    x.moveTo(cx + 72 * sx, cy - 68); x.lineTo(cx + (108 - droop) * sx, cy - 138 + droop)
    x.lineTo(cx + 28 * sx, cy - 98); x.closePath(); x.fill(); x.stroke()
    x.fillStyle = '#ffb3d3'
    x.beginPath()
    x.moveTo(cx + 68 * sx, cy - 80); x.lineTo(cx + (92 - droop) * sx, cy - 120 + droop)
    x.lineTo(cx + 42 * sx, cy - 96); x.closePath(); x.fill()
    x.fillStyle = '#fff7ee'
  })
  x.beginPath(); x.ellipse(cx, cy + 78, 72, 62, 0, 0, 7); x.fill(); x.stroke() // body
  x.beginPath(); x.ellipse(cx, cy, 112, 94, 0, 0, 7); x.fill(); x.stroke() // head
  // tail
  x.strokeStyle = '#cbb8a8'; x.lineWidth = 9; x.lineCap = 'round'
  x.beginPath(); x.arc(cx + 92, cy + 96, 34, -0.4, 1.7); x.stroke()
  // heart in paws
  x.fillStyle = '#e7548f'
  x.beginPath()
  x.moveTo(cx, cy + 108)
  x.bezierCurveTo(cx - 34, cy + 76, cx - 14, cy + 52, cx, cy + 70)
  x.bezierCurveTo(cx + 14, cy + 52, cx + 34, cy + 76, cx, cy + 108)
  x.fill()
  ;[-1, 1].forEach((sx) => {
    if (happy) { // closed happy eyes ^ ^
      x.strokeStyle = '#2b2118'; x.lineWidth = 7
      x.beginPath(); x.arc(cx + 42 * sx, cy + 2, 17, Math.PI * 1.08, Math.PI * 1.92); x.stroke()
    } else {
      x.fillStyle = '#2b2118'
      x.beginPath(); x.ellipse(cx + 42 * sx, cy - 6, 11, 17 + sad * 4, 0, 0, 7); x.fill()
      x.fillStyle = '#fff'
      x.beginPath(); x.arc(cx + 46 * sx, cy - 13, 4.5, 0, 7); x.fill()
      if (sad > 0.2) { // worried brows
        x.strokeStyle = '#8a6a55'; x.lineWidth = 5
        x.beginPath()
        x.moveTo(cx + 24 * sx, cy - 38 - sad * 6); x.lineTo(cx + 60 * sx, cy - 30 + sad * 8)
        x.stroke()
      }
      if (sad > 0.55) { // tear
        x.fillStyle = 'rgba(120,190,240,.9)'
        x.beginPath(); x.ellipse(cx + 58 * sx, cy + 22 + sad * 14, 6, 10, 0.2 * sx, 0, 7); x.fill()
      }
    }
    x.fillStyle = 'rgba(255,143,184,.8)'
    x.beginPath(); x.ellipse(cx + 76 * sx, cy + 24, 20, 11, 0, 0, 7); x.fill()
  })
  x.fillStyle = '#ff8fb8'
  x.beginPath(); x.ellipse(cx, cy + 14, 8, 6, 0, 0, 7); x.fill()
  x.strokeStyle = '#b04a6e'; x.lineWidth = 5
  if (happy) {
    x.beginPath(); x.arc(cx, cy + 22, 15, 0.1 * Math.PI, 0.9 * Math.PI); x.stroke()
  } else if (sad > 0.35) { // wobbly sad mouth
    x.beginPath(); x.arc(cx, cy + 44, 13, 1.15 * Math.PI, 1.85 * Math.PI); x.stroke()
  } else {
    x.beginPath(); x.arc(cx - 10, cy + 24, 11, 0.15 * Math.PI, 0.95 * Math.PI); x.stroke()
    x.beginPath(); x.arc(cx + 10, cy + 24, 11, 0.05 * Math.PI, 0.85 * Math.PI); x.stroke()
  }
  x.textAlign = 'center'
  if (happy) {
    x.fillStyle = '#26221f'; x.font = '600 84px Georgia, serif'
    x.fillText('forever starts now ❤️', 640, 470, 1180)
    x.font = 'italic 52px Georgia, serif'; x.fillStyle = '#8a7a6a'
    x.fillText(companionDisplayName(), 640, 545, 900)
    return
  }
  x.fillStyle = '#26221f'; x.font = '600 80px Georgia, serif'
  x.fillText('Will you marry me? 🥺', 640, 392, 1180)
  const plead = SCREEN_PLEAD[Math.min(noCount, SCREEN_PLEAD.length - 1)]
  if (plead) {
    x.font = 'italic 46px Georgia, serif'; x.fillStyle = '#8a7a6a'
    x.fillText(plead, 640, 458, 1100)
  }
  // Yes pill grows with every No, No pill shrinks (video style)
  const yesW = Math.min(980, 240 + noCount * 105)
  const yesH = Math.min(118, 74 + noCount * 7)
  const yesX = 640 - yesW / 2 - (noCount > 0 ? 40 : 130)
  x.fillStyle = '#e7548f'
  x.beginPath(); x.roundRect(yesX, 500, yesW, yesH, yesH / 2); x.fill()
  x.fillStyle = '#fff'; x.font = '700 ' + Math.min(64, 40 + noCount * 4) + 'px Nunito, sans-serif'
  x.textBaseline = 'middle'
  x.fillText('Yes', yesX + yesW / 2, 500 + yesH / 2 + 2)
  const noW = Math.max(96, 210 - noCount * 16)
  const noX = Math.min(1280 - noW - 24, yesX + yesW + 26)
  x.fillStyle = '#fff'; x.strokeStyle = '#d8d2c8'; x.lineWidth = 3
  x.beginPath(); x.roundRect(noX, 512, noW, 62, 31); x.fill(); x.stroke()
  x.fillStyle = '#4a443e'; x.font = '700 34px Nunito, sans-serif'
  x.fillText('No', noX + noW / 2, 545)
  x.textBaseline = 'alphabetic'
}
function bigScreenTexture() {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 640
  drawBigScreen(c, 'ask', 0)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function nameLabel(text) {
  // High-resolution, tightly-cropped canvas: the pill fills the sprite,
  // so the name stays crisp and large at normal camera distance
  // (the old fixed 512px canvas wasted most of its width on empty
  // margins and the two tags overlapped into an unreadable smear).
  const label = String(text || '').slice(0, 24) || 'Saathi'
  const measure = document.createElement('canvas').getContext('2d')
  measure.font = '800 112px Nunito, system-ui, sans-serif'
  const textW = Math.min(980, measure.measureText(label).width)
  const padL = 118, padR = 52, pillH = 168, pointerH = 44
  const c = document.createElement('canvas')
  c.width = Math.ceil(padL + textW + padR)
  c.height = pillH + pointerH
  const x = c.getContext('2d')
  x.font = '800 112px Nunito, system-ui, sans-serif'
  // dark pill with pointer, like the reference "● Jake" tag
  x.fillStyle = 'rgba(24,24,30,.96)'
  x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 6
  x.beginPath(); x.roundRect(4, 4, c.width - 8, pillH - 8, 52); x.fill(); x.stroke()
  x.beginPath()
  x.moveTo(c.width / 2 - 30, pillH - 6); x.lineTo(c.width / 2 + 30, pillH - 6)
  x.lineTo(c.width / 2, pillH + pointerH - 4); x.closePath(); x.fill()
  x.fillStyle = '#2dd4d4'
  x.beginPath(); x.arc(66, pillH / 2, 24, 0, 7); x.fill()
  x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'
  x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 6; x.shadowOffsetY = 3
  x.fillText(label, padL, pillH / 2 + 4, textW)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthTest: false, depthWrite: false,
    toneMapped: false, fog: false,
  }))
  const h = 0.4 // world height of the tag (group scale 1.14 on top)
  sp.scale.set(h * (c.width / c.height), h, 1)
  sp.position.y = 2.24; sp.renderOrder = 30
  return sp
}

// Slim, tall reference-style character (Jake / Emma): long legs (~50%
// of height), narrow waist/shoulders, small head (~1/8), smooth matte
// clothing, minimal face, sculpted hair. Local height ~2.02, scaled
// 1.14 in world (~2.3). Few meshes per character for phone perf.
function buildCharacter(gender, name = '') {
  const female = gender === 'female'
  const g = new THREE.Group()
  const body = new THREE.Group(); g.add(body)
  const skin = mat(female ? 0xf0c39c : 0xe6ae84, { roughness: 0.62, envMapIntensity: 0.35 })
  const hairM = mat(female ? 0x6e3b22 : 0x1c1611, { roughness: 0.55, envMapIntensity: 0.6 })
  const topMat = mat(female ? 0x8e1230 : 0x2c4a73, { roughness: 0.85, envMapIntensity: 0.3 })
  const pantsMat = mat(female ? 0x1d2a4d : 0x2e3238, { roughness: 0.88, envMapIntensity: 0.3 })
  const shoeMat = mat(female ? 0xf2f2f2 : 0x6e3b22, { roughness: 0.45, envMapIntensity: 0.7 })
  const vestMat = mat(0x191b1f, { roughness: 0.85, envMapIntensity: 0.3 })
  const S = (geo, m, x = 0, y = 0, z = 0, parent = body, cast = false) => {
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(x, y, z); mesh.userData.cast = cast; parent.add(mesh); return mesh
  }
  // tapered limb segment hanging down from its pivot (capsule, flattened)
  const limb = (rTop, len, m, parent, flat = 0.86) => {
    const mesh = S(new THREE.CapsuleGeometry(rTop, len, 4, 12), m, 0, -len / 2 - rTop * 0.4, 0, parent, true)
    mesh.scale.set(0.92, 1, flat)
    return mesh
  }
  // lathe torso profile: [[radius, y], ...] bottom->top, elliptical scale
  const lathe = (pts, m, sx, sz, parent = body) => {
    const v = pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.001), y))
    const mesh = S(new THREE.LatheGeometry(v, 20), m, 0, 0, 0, parent, true)
    mesh.scale.set(sx, 1, sz)
    return mesh
  }

  // ---- legs: hip y=1.04 (long legs), thigh .52, shin .50 ----
  const mkLeg = (sx) => {
    const hip = new THREE.Group(); hip.position.set(0.082 * sx, 1.04, 0); body.add(hip)
    limb(female ? 0.08 : 0.076, 0.4, pantsMat, hip)
    const knee = new THREE.Group(); knee.position.y = -0.52; hip.add(knee)
    const kneeBall = S(new THREE.SphereGeometry(0.058, 12, 10), pantsMat, 0, 0, 0, knee, true)
    kneeBall.scale.set(0.92, 1, 0.88)
    limb(0.057, 0.39, pantsMat, knee)
    const foot = new THREE.Group(); foot.position.set(0, -0.5, 0); knee.add(foot)
    const shoe = S(new THREE.SphereGeometry(0.062, 14, 10), shoeMat, 0, -0.018, 0.045, foot, true)
    shoe.scale.set(0.72, 0.5, 1.9)
    const sole = S(new THREE.BoxGeometry(0.085, 0.022, 0.23),
      mat(female ? 0xffffff : 0x3d2412, { roughness: 0.6 }), 0, -0.045, 0.045, foot)
    // heel block at the BACK (-Z): toes (+Z) vs heel reads at a glance
    S(new THREE.BoxGeometry(0.08, 0.05, 0.055),
      mat(female ? 0xd8d8d8 : 0x4a2c14, { roughness: 0.55 }), 0, -0.032, -0.062, foot)
    return { hip, knee, foot }
  }
  const legL = mkLeg(-1), legR = mkLeg(1)

  // ---- pelvis / waist / chest: one slim tapered lathe each ----
  const pelvis = lathe([[0.001, 0.9], [0.1, 0.93], [0.132, 1.0], [0.128, 1.08], [0.105, 1.13]],
    pantsMat, 1.08, 0.78)
  const waist = lathe([[0.108, 1.1], [female ? 0.096 : 0.108, 1.24], [female ? 0.104 : 0.116, 1.38]],
    topMat, 1.12, 0.74)
  const chest = lathe([[female ? 0.104 : 0.116, 1.36], [female ? 0.128 : 0.136, 1.5],
    [0.122, 1.6], [0.07, 1.66], [0.001, 1.68]], topMat, 1.1, 0.7)
  const shoulders = S(new THREE.SphereGeometry(0.125, 16, 10), topMat, 0, 1.615, 0, body, true)
  shoulders.scale.set(1.32, 0.42, 0.72)
  if (female) {
    const belt = S(new THREE.CylinderGeometry(0.112, 0.116, 0.04, 18), mat(0x14181f, { roughness: 0.6 }), 0, 1.115, 0)
    belt.scale.set(1.1, 1, 0.76)
  } else {
    // black vest: open-front shell over the navy shirt
    // Cylinder theta=0 is +Z (the front): start after the front gap so
    // the opening is centred on the chest and the BACK is solid black.
    // (Old start put the gap at the back -> peeth seena jaisi dikhti thi,
    // character aage chalte hue bhi ulta lagta tha.)
    const vest = S(new THREE.CylinderGeometry(0.148, 0.128, 0.56, 20, 1, true,
      0.58, Math.PI * 2 - 1.16), vestMat, 0, 1.36, 0, body, true)
    vest.scale.set(1.12, 1, 0.74)
    vest.material = vestMat.clone(); vest.material.side = THREE.DoubleSide
    const vestTop = S(new THREE.SphereGeometry(0.13, 16, 10), vestMat, 0, 1.62, -0.012, body, true)
    vestTop.scale.set(1.3, 0.4, 0.72)
    ;[-1, 1].forEach((sx) => { // front panels angled to the opening
      const panel = S(new THREE.BoxGeometry(0.085, 0.54, 0.02), vestMat, 0.104 * sx, 1.36, 0.07)
      panel.rotation.y = -0.62 * sx
    })
    for (let bi = 0; bi < 3; bi++) // shirt buttons in the opening
      S(new THREE.SphereGeometry(0.011, 8, 8), mat(0xdfe8f2, { roughness: 0.4 }), 0, 1.52 - bi * 0.12, 0.093 - bi * 0.006)
  }

  // ---- arms: narrow shoulders, slim tapered segments ----
  const mkArm = (sx) => {
    const sh = new THREE.Group(); sh.position.set(0.168 * sx, 1.6, 0); sh.rotation.z = 0.07 * sx; body.add(sh)
    const cap = S(new THREE.SphereGeometry(0.062, 12, 10), topMat, 0, 0.01, 0, sh, true)
    cap.scale.set(0.9, 1.05, 0.9)
    limb(0.052, 0.24, topMat, sh)
    const el = new THREE.Group(); el.position.y = -0.31; sh.add(el)
    const elbowBall = S(new THREE.SphereGeometry(0.043, 12, 10), topMat, 0, 0, 0, el, true)
    limb(0.043, 0.22, topMat, el)
    const hand = S(new THREE.SphereGeometry(0.04, 12, 10), skin, 0, -0.325, 0.004, el)
    hand.scale.set(0.72, 1.35, 0.38) // slim palm + fingers as one shape
    return { sh, el }
  }
  const armL = mkArm(-1), armR = mkArm(1)

  // ---- long neck + small oval head, minimal face ----
  S(new THREE.CylinderGeometry(0.034, 0.042, 0.14, 12), skin, 0, 1.7, 0)
  const head = new THREE.Group(); head.position.y = 1.875; body.add(head)
  const skull = S(new THREE.SphereGeometry(0.122, 24, 18), skin, 0, 0, 0, head, true)
  skull.scale.set(0.84, 1.14, 0.92)
  const jaw = S(new THREE.SphereGeometry(0.088, 18, 12), skin, 0, -0.072, 0.014, head)
  jaw.scale.set(0.78, 0.88, 0.82)
  const eyes = []
  ;[-1, 1].forEach((sx) => {
    const eye = S(new THREE.SphereGeometry(0.0135, 10, 8),
      mat(0x241610, { roughness: 0.35 }), 0.04 * sx, 0.012, 0.1, head)
    eye.scale.set(1.25, 0.72, 0.45)
    eyes.push(eye)
    const brow = S(new THREE.BoxGeometry(0.034, 0.005, 0.008),
      mat(female ? 0x4a2a18 : 0x20140c), 0.041 * sx, 0.045, 0.102, head)
    brow.rotation.z = -0.08 * sx; brow.rotation.y = 0.2 * sx
    const ear = S(new THREE.SphereGeometry(0.026, 10, 8), skin, 0.1 * sx, -0.012, 0, head)
    ear.scale.set(0.42, 0.85, 0.62)
  })
  const nose = S(new THREE.ConeGeometry(0.013, 0.04, 8),
    mat(female ? 0xe4ac80 : 0xd69a6e, { roughness: 0.65 }), 0, -0.032, 0.108, head)
  nose.rotation.x = Math.PI / 2 + 0.4
  const lips = S(new THREE.SphereGeometry(0.019, 10, 8),
    mat(female ? 0xa84a58 : 0x96604e, { roughness: 0.5 }), 0, -0.088, 0.09, head)
  lips.scale.set(1.15, 0.42, 0.45)

  // ---- sculpted smooth hair ----
  if (female) {
    const cap = S(new THREE.SphereGeometry(0.13, 22, 16), hairM, 0, 0.038, -0.032, head, true)
    cap.scale.set(0.9, 1.1, 0.98)
    const sweep = S(new THREE.SphereGeometry(0.11, 18, 12), hairM, 0.038, 0.105, 0.018, head)
    sweep.scale.set(0.9, 0.52, 0.85); sweep.rotation.z = -0.32 // side part
    // long straight sheet down the back to the waist
    const sheet = S(new THREE.SphereGeometry(1, 20, 16), hairM, 0, -0.4, -0.115, head, true)
    sheet.scale.set(0.108, 0.44, 0.05)
    for (let k = 0; k < 5; k++) { // strand grooves
      const groove = S(new THREE.CylinderGeometry(0.004, 0.004, 0.78, 5),
        mat(0x4e2716, { roughness: 0.6 }), -0.07 + k * 0.035, -0.4, -0.163, head)
      groove.rotation.x = 0.03
    }
    ;[-1, 1].forEach((sx) => { // side sheets framing the face
      const side = S(new THREE.SphereGeometry(1, 14, 12), hairM, 0.098 * sx, -0.22, -0.015, head)
      side.scale.set(0.032, 0.3, 0.055)
    })
  } else {
    const cap = S(new THREE.SphereGeometry(0.128, 22, 16), hairM, 0, 0.04, -0.016, head, true)
    cap.scale.set(0.92, 1.04, 0.97)
    // short messy clumps, flattened (sculpted, not spiky balls)
    ;[[0, 0.135, 0.01, 0.062], [-0.065, 0.12, 0.04, 0.054], [0.065, 0.122, 0.035, 0.056],
      [-0.04, 0.105, 0.085, 0.048], [0.05, 0.1, 0.082, 0.05], [0, 0.098, 0.098, 0.046],
      [-0.098, 0.07, 0.01, 0.05], [0.098, 0.07, 0.01, 0.05], [-0.08, 0.1, -0.065, 0.054],
      [0.08, 0.1, -0.065, 0.054], [0, 0.122, -0.082, 0.058], [-0.105, 0.015, -0.03, 0.046],
      [0.105, 0.015, -0.03, 0.046]].forEach(([x, y, z, r], i) => {
      const c = S(new THREE.SphereGeometry(r, 10, 8), hairM, x, y, z, head)
      c.scale.set(1.2, 0.55, 1.2); c.rotation.y = i * 1.3
    })
    ;[-0.055, -0.018, 0.02, 0.058].forEach((x, i) => { // fringe over forehead
      const f = S(new THREE.SphereGeometry(0.034, 10, 8), hairM, x, 0.082, 0.095, head)
      f.scale.set(0.85, 1.25, 0.55); f.rotation.z = (i - 1.5) * 0.18
    })
  }

  const label = name ? nameLabel(name) : null
  if (label) { label.position.y = 2.22; g.add(label) }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8),
    new THREE.MeshBasicMaterial({
      map: shadowTexture(), transparent: true, opacity: 0.8, depthWrite: false,
    }))
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.016
  shadow.scale.set(1, 1.25, 1); shadow.renderOrder = 1; g.add(shadow)
  g.scale.setScalar(1.14) // ~2.3 units tall in world
  return {
    group: g, body, head, eyes, chest, waist, shoulders,
    armL: armL.sh, armR: armR.sh, foreL: armL.el, foreR: armR.el,
    legL: legL.hip, legR: legR.hip, shinL: legL.knee, shinR: legR.knee,
    footL: legL.foot, footR: legR.foot,
    shadow, label, phase: Math.random() * 6, heading: 0, blinkOff: Math.random() * 4,
    vel: new THREE.Vector2(), speed: 0,
  }
}

function animateWalk(ch, speed, dt, t) {
  const k = 1 - Math.exp(-dt * 10)
  if (speed > 0.12) {
    // stride synced to speed: phase rate ~ steps, amplitude by speed
    ch.phase += dt * (1.7 + speed * 1.35)
    const amp = Math.min(1, speed / 3.2)
    const s = Math.sin(ch.phase)
    ch.legL.rotation.x += (s * 0.46 * amp - ch.legL.rotation.x) * k
    ch.legR.rotation.x += (-s * 0.46 * amp - ch.legR.rotation.x) * k
    // knee bends as the leg swings through, straightens at plant
    const bendL = Math.max(0, Math.sin(ch.phase - 1.15)) * 0.75 * amp
    const bendR = Math.max(0, Math.sin(ch.phase + Math.PI - 1.15)) * 0.75 * amp
    ch.shinL.rotation.x += (bendL - ch.shinL.rotation.x) * k
    ch.shinR.rotation.x += (bendR - ch.shinR.rotation.x) * k
    ch.armL.rotation.x += (-s * 0.3 * amp - ch.armL.rotation.x) * k
    ch.armR.rotation.x += (s * 0.3 * amp - ch.armR.rotation.x) * k
    ch.foreL.rotation.x += (-0.32 - Math.max(0, -s) * 0.3 * amp - ch.foreL.rotation.x) * k
    ch.foreR.rotation.x += (-0.32 - Math.max(0, s) * 0.3 * amp - ch.foreR.rotation.x) * k
    ch.body.position.y = Math.abs(Math.cos(ch.phase)) * 0.016 * amp
    ch.body.rotation.z = Math.sin(ch.phase) * 0.018 * amp // hip sway
    ch.body.rotation.x = -0.04 * amp // slight lean into movement (+Z front)
    ch.head.rotation.z = Math.sin(ch.phase) * 0.02
    ch.footL.rotation.x = Math.sin(ch.phase + 0.8) * 0.34 * amp
    ch.footR.rotation.x = Math.sin(ch.phase + Math.PI + 0.8) * 0.34 * amp
  } else {
    for (const j of [ch.legL, ch.legR, ch.shinL, ch.shinR]) j.rotation.x += (0 - j.rotation.x) * k
    ch.armL.rotation.x += (Math.sin(t * 1.5) * 0.04 - ch.armL.rotation.x) * k
    ch.armR.rotation.x += (-Math.sin(t * 1.5) * 0.04 - ch.armR.rotation.x) * k
    ch.foreL.rotation.x += (-0.12 - ch.foreL.rotation.x) * k
    ch.foreR.rotation.x += (-0.12 - ch.foreR.rotation.x) * k
    ch.body.position.y = Math.sin(t * 1.7) * 0.01
    ch.body.rotation.z += (Math.sin(t * 0.9) * 0.01 - ch.body.rotation.z) * k
    ch.body.rotation.x += (0 - ch.body.rotation.x) * k
    ch.footL.rotation.x += (0 - ch.footL.rotation.x) * k
    ch.footR.rotation.x += (0 - ch.footR.rotation.x) * k
    ch.head.rotation.z = Math.sin(t * 0.85) * 0.02
    const br = 1 + Math.sin(t * 1.9) * 0.018 // idle breathing
    ch.chest.scale.set(1.1 * br, 1, 0.7 * br)
    ch.shoulders.position.y = 1.615 + Math.sin(t * 1.9) * 0.006
  }
}

const lerpAngle = (a, b, k) => {
  let d = (b - a) % (Math.PI * 2)
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return a + d * k
}
// Smallest signed angle from a to b, and how aligned a character's
// facing is with where it is actually moving (1 = straight ahead,
// 0 = sideways, -1 = backwards). Movement is scaled by alignment so
// nobody moonwalks backwards while still turning around.
const angleDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const facingAlign = (heading, moveHeading) =>
  Math.max(0, Math.cos(angleDiff(heading, moveHeading)))

// Full-screen game: layout fills the viewport even where native
// fullscreen is unavailable (iOS Safari); where supported we also ask
// for real fullscreen from the user's tap.
function enterFullscreen() {
  try {
    const el = document.documentElement
    if (el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen().catch(() => {})
    }
  } catch { /* layout is already full-viewport */ }
}
function exitFullscreen() {
  try {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  } catch { /* ignore */ }
}

export function Museum({ onDone, onBack }) {
  const [gender, setGender] = useState(null) // player's gender
  if (!gender) {
    return <CharacterSelect onBack={onBack}
      onPick={(g) => { enterFullscreen(); setGender(g) }} />
  }
  return <MuseumGame gender={gender}
    onDone={() => { exitFullscreen(); onDone() }}
    onBack={onBack ? () => { exitFullscreen(); onBack() } : null}
    onChange={() => setGender(null)} />
}

function CharacterSelect({ onPick, onBack }) {
  const [sel, setSel] = useState('male')
  return (
    <section className="museum-full char-select-full" style={{ textAlign: 'center' }}>
      {onBack && <button className="museum-exit" onClick={onBack} aria-label="Peeche jao">←</button>}
      <h2>🏛️ Love Museum</h2>
      <p className="sub">
        Last surprise — ek 3D museum jahan diwalo par tumhari yaadein lagi hain.
        {cfg.name}, pehle batao tum kaun ho? {companionDisplayName()} museum me tumhare saath-saath ghumega.
      </p>
      <div className="char-grid">
        <button className={'char-card glass' + (sel === 'male' ? ' sel' : '')} onClick={() => setSel('male')} aria-pressed={sel === 'male'}>
          <span className="char-emoji">🧑</span>
          <b>Main Male hoon</b>
          <small>{cfg.name}, tumhara character male hoga,<br />saathi {companionDisplayName()} (female) saath chalegi</small>
        </button>
        <button className={'char-card glass' + (sel === 'female' ? ' sel' : '')} onClick={() => setSel('female')} aria-pressed={sel === 'female'}>
          <span className="char-emoji">👩</span>
          <b>Main Female hoon</b>
          <small>{cfg.name}, tumhara character female hoga,<br />saathi {companionDisplayName()} (male) saath chalega</small>
        </button>
      </div>
      <button className="btn" style={{ marginTop: '1.4rem', fontSize: '1.05rem' }} onClick={() => onPick(sel)}>
        Museum me chalo 🏛️
      </button>
      <p className="sub" style={{ marginTop: '1rem', fontSize: '.9rem' }}>
        Chalna: screen wale game buttons, ya keyboard par W A S D / arrow keys.
      </p>
    </section>
  )
}

function MuseumGame({ gender, onDone, onBack, onChange }) {
  const mountRef = useRef(null)
  const input = useRef({ fwd: 0, strafe: 0 })
  const api = useRef({})
  const [bubble, setBubble] = useState('Chalo, museum ghumte hain! Diwalo wali photos dekho 💖')
  const [nearArch, setNearArch] = useState(false)
  const [stage, setStage] = useState('walk') // walk | propose | ask | kiss | done
  const [noCount, setNoCount] = useState(0)
  const [noPos, setNoPos] = useState(null) // {left, top} % — No button dodge position
  const [room, setRoom] = useState(ROOMS[0])
  const [carrying, setCarrying] = useState(false)
  const [holding, setHolding] = useState(false)
  const [kissNoCount, setKissNoCount] = useState(0)
  const [kissNoPos, setKissNoPos] = useState(null)
  const [camHint, setCamHint] = useState(true)
  const companionName = companionDisplayName()

  useEffect(() => {
    const mount = mountRef.current
    const W = 30, D = 110, H = 9 // 5 connected rooms along -z
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.16
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    mount.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0xdcd9d2)
    scene.fog = new THREE.Fog(0xe3ded4, 34, 104) // depth ke liye halki dhund
    // image-based lighting: materials ko asli chamak/reflection mile
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environmentIntensity = 0.38
    const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 170)

    const resize = () => {
      const w = mount.clientWidth, h = mount.clientHeight
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    resize()
    window.addEventListener('resize', resize)
    window.addEventListener('orientationchange', resize)
    document.addEventListener('fullscreenchange', resize)

    // lights
    scene.add(new THREE.HemisphereLight(0xfff6ea, 0x8a7f72, 0.72))
    const sun = new THREE.DirectionalLight(0xfff1dd, 2.1)
    sun.position.set(10, 16, 8)
    sun.castShadow = true
    const shadowSize = 1024
    sun.shadow.mapSize.set(shadowSize, shadowSize)
    sun.shadow.camera.left = -17; sun.shadow.camera.right = 17
    sun.shadow.camera.top = 17; sun.shadow.camera.bottom = -17
    sun.shadow.camera.near = 2; sun.shadow.camera.far = 46
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.025
    sun.shadow.radius = 5
    scene.add(sun); scene.add(sun.target)
    // character pop: peeche se gulabi rim light + saamne garam key light
    const rim = new THREE.DirectionalLight(0xffb3d3, 1.25)
    scene.add(rim); scene.add(rim.target)
    const charKey = new THREE.PointLight(0xffe6c8, 7.5, 9, 1.9)
    scene.add(charKey)

    // floor + carpet
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({
        map: floorTexture(), roughness: 0.16, metalness: 0.06, envMapIntensity: 1.15,
      }))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    scene.add(floor)
    // polished floor par light ki lambi chamak (fake reflection streaks)
    const streakTex = poolTexture()
    ;[46, 24, 2, -20, -42].forEach((z) => {
      const streak = new THREE.Mesh(new THREE.PlaneGeometry(9, 15),
        new THREE.MeshBasicMaterial({
          map: streakTex, transparent: true, opacity: 0.34,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }))
      streak.rotation.x = -Math.PI / 2
      streak.position.set(0, 0.045, z)
      scene.add(streak)
    })
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 38), mat(0xa63a52, { roughness: 0.95 }))
    carpet.rotation.x = -Math.PI / 2
    carpet.position.set(0, 0.02, -36)
    scene.add(carpet)
    ;[-2.2, 2.2].forEach((x) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 38),
        mat(0xd9a441, { metalness: 0.7, roughness: 0.3 }))
      strip.position.set(x, 0.03, -36)
      scene.add(strip)
    })

    // walls + ceiling
    const wallM = mat(0xffffff, { map: wallTexture(), roughness: 0.94 })
    const mkWall = (w, x, z, ry) => {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, H), wallM)
      wall.position.set(x, H / 2, z); wall.rotation.y = ry
      scene.add(wall)
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(w, 0.32, 0.18), mat(0xb9b3a8))
      skirt.position.set(x, 0.16, z); skirt.rotation.y = ry
      skirt.translateZ(0.05)
      scene.add(skirt)
      const trim = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, 0.16),
        mat(0xd9a441, { metalness: 0.7, roughness: 0.3 }))
      trim.position.set(x, H - 0.5, z); trim.rotation.y = ry
      trim.translateZ(0.05)
      scene.add(trim)
    }
    mkWall(W, 0, -D / 2, 0)
    mkWall(W, 0, D / 2, Math.PI)
    mkWall(D, -W / 2, 0, Math.PI / 2)
    mkWall(D, W / 2, 0, -Math.PI / 2)
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(0x232326, { roughness: 1 }))
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H
    scene.add(ceil)
    for (let z = -50; z <= 50; z += 10) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(W, 0.3, 0.42), mat(0x17171a, { roughness: 0.9 }))
      beam.position.set(0, H - 0.25, z)
      scene.add(beam)
      // hanging heart lamp
      const lamp = new THREE.Mesh(heartGeometry(0.85),
        mat(0xff8fbf, { emissive: 0xff4d94, emissiveIntensity: 0.9, roughness: 0.4 }))
      lamp.position.set(0, H - 1.7, z)
      scene.add(lamp)
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), mat(0xd9a441, { metalness: 0.7 }))
      rod.position.set(0, H - 0.9, z)
      scene.add(rod)
    }

    ;[-9, 9].forEach((x) => {
      const track = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, D - 6), mat(0x101013))
      track.position.set(x, H - 0.42, 0); scene.add(track)
      for (let z = -48; z <= 48; z += 8) {
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.3, 10), mat(0x101013))
        head.position.set(x, H - 0.62, z); head.rotation.x = 0.5; scene.add(head)
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12),
          mat(0xfff3d0, { emissive: 0xffe9b0, emissiveIntensity: 2 }))
        lens.position.set(x, H - 0.76, z + 0.07); lens.rotation.x = Math.PI / 2 - 0.5; scene.add(lens)
      }
    })

    // divider walls with doorways between rooms
    const doorZs = [34, 12, -10, -32]
    const roomSigns = ['📸 Photo Gallery', '💌 Letters Room', '🌸 Love Garden', '💍 Propose Hall']
    const signTexture = (text) => {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 192
      const x = c.getContext('2d')
      const g = x.createLinearGradient(0, 0, 1024, 0)
      g.addColorStop(0, '#7a1f4d'); g.addColorStop(.5, '#c2437f'); g.addColorStop(1, '#7a1f4d')
      x.fillStyle = g; x.fillRect(0, 0, 1024, 192)
      x.strokeStyle = '#ffd98a'; x.lineWidth = 7; x.strokeRect(14, 14, 996, 164)
      x.textAlign = 'center'; x.fillStyle = '#fff'
      x.font = '700 74px Georgia, serif'; x.fillText(text, 512, 122)
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex
    }
    doorZs.forEach((dz, di) => {
      ;[-1, 1].forEach((side) => {
        const segW = W / 2 - 2.7
        const seg = new THREE.Mesh(new THREE.BoxGeometry(segW, H, 0.35),
          mat([0xffffff, 0xf7ecd9, 0xe2efdd, 0xffffff][di], { map: wallTexture(), roughness: .95 }))
        seg.position.set(side * (2.7 + segW / 2), H / 2, dz)
        scene.add(seg)
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(segW, 0.32, 0.42), mat(0xb9b3a8))
        skirt.position.set(side * (2.7 + segW / 2), .16, dz); scene.add(skirt)
      })
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.4, H - 4.6, 0.35), wallM)
      lintel.position.set(0, 4.6 + (H - 4.6) / 2, dz); scene.add(lintel)
      ;[-2.7, 2.7].forEach((x) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(.22, .28, 4.6, 12), mat(0xfaf0f5, { roughness: .5 }))
        post.position.set(x, 2.3, dz); scene.add(post)
        const cap = new THREE.Mesh(new THREE.SphereGeometry(.34, 12, 10),
          mat(0xd9a441, { metalness: .75, roughness: .28 }))
        cap.position.set(x, 4.75, dz); scene.add(cap)
      })
      const doorArch = new THREE.Mesh(new THREE.TorusGeometry(2.7, .13, 8, 32, Math.PI),
        mat(0xd9a441, { metalness: .75, roughness: .28 }))
      doorArch.position.set(0, 4.6, dz); scene.add(doorArch)
      ;[0.24, -0.24].forEach((off) => {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.2),
          new THREE.MeshStandardMaterial({ map: signTexture(roomSigns[di]), roughness: .7 }))
        sign.position.set(0, 6.1, dz + off)
        if (off < 0) sign.rotation.y = Math.PI
        scene.add(sign)
      })
    })

    // pillars
    const pillarM = mat(0xfaf0f5, { roughness: 0.5 })
    const goldM = mat(0xd9a441, { metalness: 0.75, roughness: 0.28 })
    ;[-12.5, 12.5].forEach((x) => [-44, -32, -20, -6, 8, 22, 36, 50].forEach((z) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, H - 1, 18), pillarM)
      p.position.set(x, (H - 1) / 2, z)
      scene.add(p)
      ;[0.35, H - 1.35].forEach((y) => {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 1.7), goldM)
        cap.position.set(x, y, z)
        scene.add(cap)
      })
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 8, 24), goldM)
      band.rotation.x = Math.PI / 2; band.position.set(x, 3.2, z)
      scene.add(band)
    }))

    // framed pictures on both side walls
    const frameSpots = []
    const loader = new THREE.TextureLoader()
    // no crossOrigin: uploaded photos arrive as data URLs
    const photos = cfg.photos.length ? cfg.photos : [{}]
    let fi = 0
    ;[-1, 1].forEach((side) => [40, 48, 16, 20.5, 25, 29.5].forEach((z) => {
      const i = fi++
      const photo = photos[i % photos.length]
      const grp = new THREE.Group()
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.3, 4.1, 0.14), mat(0x1c1c1e, { roughness: 0.5 }))
      grp.add(frame)
      const inner = new THREE.Mesh(new THREE.BoxGeometry(3.08, 3.88, 0.15), mat(0xffffff, { roughness: 0.9 }))
      grp.add(inner)
      const artM = new THREE.MeshStandardMaterial({ map: artTexture(photo, i), roughness: 0.6 })
      const art = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 3.5), artM)
      art.position.z = 0.09
      grp.add(art)
      // sunehri andar wali kinari + glass reflection streak
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.86, 3.64, 0.1),
        mat(0xd9a441, { metalness: 0.85, roughness: 0.24, envMapIntensity: 1.2 }))
      trim.position.z = 0.045; grp.add(trim)
      art.position.z = 0.105
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 3.5),
        new THREE.MeshBasicMaterial({
          map: glassTexture(), transparent: true, opacity: 0.55, depthWrite: false,
        }))
      glass.position.z = 0.125; grp.add(glass)
      // frame ke peeche diwal par garam light pool
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 7.2),
        new THREE.MeshBasicMaterial({
          map: poolTexture(), transparent: true, opacity: 0.5,
          blending: THREE.AdditiveBlending, depthWrite: false,
        }))
      pool.position.z = -0.09; grp.add(pool)
      if (photo.src) {
        loader.load(photo.src, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace
          artM.map = tex; artM.needsUpdate = true
        }, undefined, () => {})
      }
      // ceiling spotlight fixture above the frame
      const spotArm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8), mat(0x26262a))
      spotArm.rotation.x = Math.PI / 2.6; spotArm.position.set(0, 2.75, 0.55); grp.add(spotArm)
      const spotHead = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.34, 14), mat(0x26262a, { roughness: 0.4 }))
      spotHead.rotation.x = 0.7; spotHead.position.set(0, 2.45, 1.05); grp.add(spotHead)
      const spotLens = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16),
        mat(0xfff3d0, { emissive: 0xffe9b0, emissiveIntensity: 2.2 }))
      spotLens.rotation.x = -0.7 + Math.PI; spotLens.position.set(0, 2.32, 1.12); grp.add(spotLens)
      grp.position.set(side * (W / 2 - 0.18), 3.15, z)
      grp.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
      scene.add(grp)
      frameSpots.push(new THREE.Vector3(side * (W / 2 - 2.5), 3.15, z))
    }))

    ;[-9.5, 9.5].forEach((x) => {
      const i = fi++
      const photo = photos[i % photos.length]
      const grp = new THREE.Group()
      grp.add(new THREE.Mesh(new THREE.BoxGeometry(3.3, 4.1, 0.14), mat(0x1c1c1e, { roughness: 0.5 })))
      const matBoard = new THREE.Mesh(new THREE.BoxGeometry(3.08, 3.88, 0.15), mat(0xffffff, { roughness: 0.9 }))
      grp.add(matBoard)
      const artM = new THREE.MeshStandardMaterial({ map: artTexture(photo, i), roughness: 0.6 })
      const art = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 3.5), artM)
      art.position.z = 0.09
      grp.add(art)
      if (photo.src) loader.load(photo.src, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace; artM.map = tex; artM.needsUpdate = true
      }, undefined, () => {})
      grp.position.set(x, 3.15, -D / 2 + 0.18)
      scene.add(grp)
      frameSpots.push(new THREE.Vector3(x, 3.15, -D / 2 + 2.5))
    })


    // benches + flower pedestals (also simple colliders)
    const colliders = []
    ;[-7.5, 7.5].forEach((x) => [19, 27, 45].forEach((z) => {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 1.1), mat(0x9c5a86, { roughness: 0.8 }))
      bench.position.set(x, 0.62, z)
      scene.add(bench)
      ;[-1.4, 1.4].forEach((dx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 0.9), goldM)
        leg.position.set(x + dx, 0.28, z)
        scene.add(leg)
      })
      colliders.push({ x, z, r: 1.9 })
    }))
    ;[-4.2, 4.2].forEach((x) => [37, 23, -38].forEach((z) => {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.15, 14), pillarM)
      ped.position.set(x, 0.58, z)
      scene.add(ped)
      const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.55, 12), mat(0xc2437f))
      vase.position.set(x, 1.42, z)
      scene.add(vase)
      for (let k = 0; k < 7; k++) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8),
          mat([0xff8fbf, 0xffb3d3, 0xd9c7ff, 0xfff1a8][k % 4], { roughness: 0.6 }))
        const a = (k / 7) * Math.PI * 2
        fl.position.set(x + Math.cos(a) * 0.3, 1.85 + (k % 3) * 0.12, z + Math.sin(a) * 0.3)
        scene.add(fl)
      }
      colliders.push({ x, z, r: 0.95 })
    }))

    // banner + heart arch + ring pedestal (propose spot)
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.4),
      new THREE.MeshStandardMaterial({ map: bannerTexture(), roughness: 0.7 }))
    banner.position.set(0, 7.75, -D / 2 + 0.3)
    const welcome = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.25),
      new THREE.MeshStandardMaterial({ map: bannerTexture('Welcome, ' + cfg.name, '♥ Love Museum ♥'), roughness: 0.7 }))
    welcome.position.set(0, 6.9, D / 2 - 0.3); welcome.rotation.y = Math.PI; scene.add(welcome)
    scene.add(banner)
    // lobby centerpiece (video style): black accent wall, main photo,
    // white pedestal with angled black plaque
    const accent = new THREE.Mesh(new THREE.BoxGeometry(17, 7.6, 0.35), mat(0x141416, { roughness: 0.92 }))
    accent.position.set(0, 3.8, 35.4); scene.add(accent)
    const accentBase = new THREE.Mesh(new THREE.BoxGeometry(19, 0.55, 2.6), mat(0xf4f1ea, { roughness: 0.8 }))
    accentBase.position.set(0, 0.27, 36.6); scene.add(accentBase)
    {
      const photo = (cfg.photos && cfg.photos[0]) || {}
      const mainFrame = new THREE.Mesh(new THREE.BoxGeometry(3.7, 4.7, 0.16), mat(0xffffff, { roughness: 0.7 }))
      mainFrame.position.set(0, 4.35, 35.66); scene.add(mainFrame)
      const mainArtM = new THREE.MeshStandardMaterial({ map: artTexture(photo, 0), roughness: 0.6 })
      const mainArt = new THREE.Mesh(new THREE.PlaneGeometry(3.35, 4.35), mainArtM)
      mainArt.position.set(0, 4.35, 35.76); scene.add(mainArt)
      if (photo.src) loader.load(photo.src, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace; mainArtM.map = tex; mainArtM.needsUpdate = true
      }, undefined, () => {})
    }
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.25, 1.7), mat(0xf7f4ee, { roughness: 0.75 }))
    pedestal.position.set(0, 0.62, 38.4); scene.add(pedestal)
    const plaqueGrp = new THREE.Group()
    const plaqueBack = new THREE.Mesh(new THREE.BoxGeometry(3.9, 1.95, 0.14), mat(0x101013, { roughness: 0.6 }))
    plaqueGrp.add(plaqueBack)
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(3.75, 1.85),
      new THREE.MeshStandardMaterial({ map: collectionPlaqueTexture(), roughness: 0.55 }))
    plaque.position.z = 0.085; plaqueGrp.add(plaque)
    plaqueGrp.position.set(0, 1.78, 38.2)
    plaqueGrp.rotation.x = -0.42 // angled up toward the visitor
    scene.add(plaqueGrp)
    colliders.push({ x: 0, z: 38.4, r: 2.4 })
    // big screen in propose hall (cat + Will you marry me)
    const screenGrp = new THREE.Group()
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(11.4, 5.9, 0.28), mat(0x1c1c1e, { roughness: 0.4 }))
    screenGrp.add(screenFrame)
    const screenTex = bigScreenTexture()
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(10.9, 5.45),
      new THREE.MeshBasicMaterial({ map: screenTex }))
    screenMesh.position.z = 0.16; screenGrp.add(screenMesh)
    screenGrp.position.set(0, 3.85, -D / 2 + 0.32)
    scene.add(screenGrp)
    const arch = new THREE.Group()
    ;[-2.6, 2.6].forEach((x) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 4.6, 14), pillarM)
      col.position.set(x, 2.3, 0)
      arch.add(col)
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.45, 14, 10), goldM)
      cap.position.set(x, 4.75, 0)
      arch.add(cap)
    })
    const bigHeart = new THREE.Mesh(heartGeometry(3.1),
      mat(0xff5c9e, { emissive: 0xd6336c, emissiveIntensity: 0.55, roughness: 0.35 }))
    bigHeart.position.set(0, 5.6, -0.3)
    arch.add(bigHeart)
    const archRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.14, 10, 48), goldM)
    archRing.position.set(0, 3.4, 0)
    arch.add(archRing)
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8),
        mat(0xffe9b0, { emissive: 0xffc95e, emissiveIntensity: 2.4 }))
      bulb.position.set(Math.cos(a) * 2.9, 3.4 + Math.sin(a) * 2.9, 0.12)
      arch.add(bulb)
    }
    bigHeart.userData.dynamic = true
    arch.position.set(0, 0, -52.9)
    scene.add(arch)
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.28, 36), mat(0xe8c9da, { roughness: 0.4 }))
    dais.position.set(0, 0.14, -49.3)
    scene.add(dais)
    const daisTrim = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.07, 8, 48), goldM)
    daisTrim.rotation.x = Math.PI / 2
    daisTrim.position.set(0, 0.29, -49.3)
    scene.add(daisTrim)
    colliders.push({ x: 0, z: -51, r: 1.1 })


    // ===== room decor =====
    // Lobby: heart statue + reception desk
    ;[-9, 9].forEach((x) => {
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(.8, 1, 1.4, 16), pillarM)
      ped.position.set(x, .7, 44); scene.add(ped)
      const hs = new THREE.Mesh(heartGeometry(1.5),
        mat(0xff5c9e, { emissive: 0xd6336c, emissiveIntensity: .45, roughness: .35 }))
      hs.position.set(x, 2.5, 44); scene.add(hs)
      colliders.push({ x, z: 44, r: 1.5 })
    })
    // Letters room: bookshelves (canvas texture), table + lamps, letter plaques
    const shelfTexture = () => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 640
      const x = c.getContext('2d'); x.fillStyle = '#5b3a2e'; x.fillRect(0, 0, 512, 640)
      const cols = ['#c2437f', '#2f7f8f', '#d9a441', '#7a4a86', '#e7548f', '#4a7a5b', '#b01e4e']
      for (let row = 0; row < 4; row++) {
        let bx = 18
        while (bx < 470) {
          const bw = 26 + Math.random() * 30, bh = 105 + Math.random() * 30
          x.fillStyle = cols[Math.floor(Math.random() * cols.length)]
          x.fillRect(bx, row * 160 + 145 - bh, bw, bh)
          x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(bx + 4, row * 160 + 150 - bh, bw - 8, 6)
          bx += bw + 5
        }
        x.fillStyle = '#3d261c'; x.fillRect(0, row * 160 + 145, 512, 15)
      }
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex
    }
    const shelfTex = shelfTexture()
    ;[-1, 1].forEach((side) => [-6, 1, 8].forEach((z) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(.7, 5.6, 5.4), mat(0x5b3a2e, { roughness: .85 }))
      shelf.position.set(side * (W / 2 - .55), 2.8, z); scene.add(shelf)
      const front = new THREE.Mesh(new THREE.PlaneGeometry(5.1, 5.3),
        new THREE.MeshStandardMaterial({ map: shelfTex, roughness: .85 }))
      front.position.set(side * (W / 2 - .92), 2.8, z)
      front.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
      scene.add(front)
    }))
    ;[-6.5, 6.5].forEach((x) => {
      const table = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, .18, 24), mat(0x8a5a44, { roughness: .6 }))
      table.position.set(x, 1.05, 1); scene.add(table)
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(.18, .3, 1, 12), goldM)
      leg.position.set(x, .5, 1); scene.add(leg)
      const lampShade = new THREE.Mesh(new THREE.ConeGeometry(.55, .6, 16, 1, true),
        mat(0xffd98a, { emissive: 0xffb84d, emissiveIntensity: .8, side: THREE.DoubleSide }))
      lampShade.position.set(x, 1.95, 1); scene.add(lampShade)
      colliders.push({ x, z: 1, r: 2.1 })
    })
    const plaqueTexture = (title) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 384
      const x = c.getContext('2d')
      x.fillStyle = '#fff8ee'; x.fillRect(0, 0, 512, 384)
      x.strokeStyle = '#d9a441'; x.lineWidth = 10; x.strokeRect(16, 16, 480, 352)
      x.textAlign = 'center'; x.fillStyle = '#c2437f'; x.font = '90px serif'
      x.fillText('💌', 256, 140)
      x.fillStyle = '#5b2a4a'; x.font = 'italic 600 44px Georgia, serif'
      const words = String(title || 'For you').split(' '); let line = '', ly = 225
      for (const w of words) {
        if ((line + ' ' + w).trim().length > 18) { x.fillText(line.trim(), 256, ly); ly += 52; line = w }
        else line += ' ' + w
      }
      x.fillText(line.trim(), 256, ly)
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex
    }
    ;(cfg.letters || []).slice(0, 6).forEach((l, i) => {
      const side = i % 2 ? 1 : -1
      const z = [-7.5, -2.5, 3.5, 8.5][Math.floor(i / 2) % 4]
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.25),
        new THREE.MeshStandardMaterial({ map: plaqueTexture(l.title), roughness: .7 }))
      plaque.position.set(side * (W / 2 - .18), 4.4, z)
      plaque.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
      scene.add(plaque)
      frameSpots.push(new THREE.Vector3(side * (W / 2 - 2.5), 4.4, z))
    })
    // Garden: grass, sky ceiling, plants, heart tree, fountain, string lights
    const grass = new THREE.Mesh(new THREE.PlaneGeometry(W - 1, 21.6), mat(0x7fbf7a, { roughness: 1 }))
    grass.rotation.x = -Math.PI / 2; grass.position.set(0, .035, -21); scene.add(grass)
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(W - 1, 21.6),
      new THREE.MeshBasicMaterial({ color: 0xbfe3ff }))
    sky.rotation.x = Math.PI / 2; sky.position.set(0, H - .06, -21); scene.add(sky)
    const plantAt = (x, z, big = false) => {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(.5, .65, .8, 12), mat(0xb56545, { roughness: .9 }))
      pot.position.set(x, .4, z); scene.add(pot)
      const greens = [0x4a9a5b, 0x66bb7a, 0x3d8a4e]
      for (let k = 0; k < (big ? 7 : 4); k++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry((big ? .85 : .55) - k * .05, 12, 10),
          mat(greens[k % 3], { roughness: .82 }))
        const a = k * 2.4
        leaf.position.set(x + Math.cos(a) * .35, 1.25 + k * .22, z + Math.sin(a) * .35)
        leaf.scale.set(1, 0.78, 1)
        scene.add(leaf)
      }
      // alag-alag patte (ellipsoid, ghumaye hue) + tehniyan
      for (let k = 0; k < (big ? 10 : 6); k++) {
        const a = k * 2.39, r = 0.45 + (k % 4) * 0.16
        const lf = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 6),
          mat(greens[k % 3], { roughness: 0.75 }))
        lf.scale.set(0.45, 0.16, 1.35)
        lf.position.set(x + Math.cos(a) * r, 1.15 + (k % 5) * 0.24, z + Math.sin(a) * r)
        lf.rotation.set(0.5 + (k % 3) * 0.22, -a, 0.25)
        scene.add(lf)
      }
      for (let k = 0; k < 4; k++) {
        const fl = new THREE.Mesh(new THREE.SphereGeometry(.14, 8, 8),
          mat([0xff8fbf, 0xfff1a8, 0xff6fa5][k % 3], { roughness: .6 }))
        const a = k * 1.05
        fl.position.set(x + Math.cos(a) * .62, 1.5 + (k % 3) * .3, z + Math.sin(a) * .62)
        scene.add(fl)
      }
      colliders.push({ x, z, r: 1.15 })
    }
    ;[-12, 12].forEach((x) => [-29, -24, -18, -13].forEach((z) => plantAt(x, z)))
    plantAt(-8, -21, true)
    // heart tree canopy over the big plant
    const treeHeart = new THREE.Mesh(heartGeometry(2.2),
      mat(0xff7fb0, { emissive: 0xc2437f, emissiveIntensity: .35, roughness: .6 }))
    treeHeart.position.set(-8, 4.6, -21); treeHeart.userData.dynamic = true; scene.add(treeHeart)
    // fountain
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, .8, 28), pillarM)
    basin.position.set(8, .4, -21); scene.add(basin)
    const water = new THREE.Mesh(new THREE.CircleGeometry(2.05, 36),
      new THREE.MeshPhysicalMaterial({
        color: 0x6fcdf5, roughness: .06, metalness: .05, transparent: true, opacity: .88,
        envMapIntensity: 1.6, clearcoat: 0.7, clearcoatRoughness: 0.15,
      }))
    water.rotation.x = -Math.PI / 2; water.position.set(8, .82, -21); water.userData.dynamic = true; scene.add(water)
    const dropCount = 70
    const dropPos = new Float32Array(dropCount * 3)
    for (let k = 0; k < dropCount; k++) {
      const a = Math.random() * Math.PI * 2, r = 0.25 + Math.random() * 1.5
      dropPos[k * 3] = 8 + Math.cos(a) * r
      dropPos[k * 3 + 1] = 0.9 + Math.random() * 1.9
      dropPos[k * 3 + 2] = -21 + Math.sin(a) * r
    }
    const dropGeo = new THREE.BufferGeometry()
    dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3))
    const droplets = new THREE.Points(dropGeo, new THREE.PointsMaterial({
      color: 0xbfeaff, size: 0.075, map: glowTexture(), transparent: true,
      opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    scene.add(droplets)
    const fCol = new THREE.Mesh(new THREE.CylinderGeometry(.22, .34, 1.7, 12), pillarM)
    fCol.position.set(8, 1.6, -21); scene.add(fCol)
    const fHeart = new THREE.Mesh(heartGeometry(.85),
      mat(0xff8fbf, { emissive: 0xff4d94, emissiveIntensity: .7, roughness: .4 }))
    fHeart.position.set(8, 2.9, -21); fHeart.userData.dynamic = true; scene.add(fHeart)
    colliders.push({ x: 8, z: -21, r: 2.9 })
    // string lights across garden + propose hall
    const bulbGlowPos = []
    ;[-14, -21, -28, -38, -45].forEach((z) => {
      for (let k = 0; k <= 12; k++) {
        const x = -13 + k * (26 / 12)
        const y = 7.6 - Math.sin((k / 12) * Math.PI) * 1.1
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 8),
          mat(0xffe9b0, { emissive: 0xffc95e, emissiveIntensity: 2.4 }))
        bulb.position.set(x, y, z); scene.add(bulb)
        bulbGlowPos.push(x, y, z)
      }
    })
    const bulbGlowGeo = new THREE.BufferGeometry()
    bulbGlowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(bulbGlowPos), 3))
    scene.add(new THREE.Points(bulbGlowGeo, new THREE.PointsMaterial({
      color: 0xffd9a0, size: 0.85, map: glowTexture(), transparent: true,
      opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
    })))
    // propose hall flower rows
    ;[-5.6, 5.6].forEach((x) => [-36, -40, -44].forEach((z) => plantAt(x, z)))

    // floating hearts + falling petals
    const floaters = []
    for (let k = 0; k < 12; k++) {
      const h = new THREE.Mesh(heartGeometry(0.32 + Math.random() * 0.3),
        mat([0xff8fbf, 0xffb3d3, 0xd9c7ff][k % 3],
          { emissive: 0xc2437f, emissiveIntensity: 0.35, transparent: true, opacity: 0.9 }))
      h.userData.dynamic = true
      h.position.set((Math.random() - 0.5) * (W - 6), 3 + Math.random() * 4.5, (Math.random() - 0.5) * (D - 8))
      scene.add(h)
      floaters.push({ h, base: h.position.y, sp: 0.6 + Math.random(), ph: Math.random() * 7 })
    }
    const petalCount = 110
    const petalPos = new Float32Array(petalCount * 3)
    for (let k = 0; k < petalCount; k++) {
      petalPos[k * 3] = (Math.random() - 0.5) * (W - 4)
      petalPos[k * 3 + 1] = Math.random() * H
      petalPos[k * 3 + 2] = (Math.random() - 0.5) * (D - 4)
    }
    const petalGeo = new THREE.BufferGeometry()
    petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3))
    const petals = new THREE.Points(petalGeo, new THREE.PointsMaterial({
      color: 0xffb3d3, size: 0.24, map: glowTexture(), transparent: true,
      opacity: 0.75, depthWrite: false,
    }))
    scene.add(petals)
    // hawa me tairti sunehri dhool (dust motes) — roshni me chamakti hai
    const dustCount = 0
    const dustPos = new Float32Array(dustCount * 3)
    for (let k = 0; k < dustCount; k++) {
      dustPos[k * 3] = (Math.random() - 0.5) * (W - 5)
      dustPos[k * 3 + 1] = 0.4 + Math.random() * 6.5
      dustPos[k * 3 + 2] = (Math.random() - 0.5) * (D - 6)
    }
    const dustGeo = new THREE.BufferGeometry()
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3))
    const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: 0xffe2b0, size: 0.09, map: glowTexture(), transparent: true,
      opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    scene.add(dust)

    // ---- performance: merge all static decor by material ----
    // (hundreds of small meshes -> a few dozen draw calls)
    scene.updateMatrixWorld(true)
    {
      const byMat = new Map()
      const statics = []
      scene.traverse((o) => {
        if (o.isMesh && !o.userData.dynamic) statics.push(o)
      })
      for (const o of statics) {
        let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
        geo.applyMatrix4(o.matrixWorld)
        if (!byMat.has(o.material)) byMat.set(o.material, [])
        byMat.get(o.material).push(geo)
        o.parent.remove(o)
      }
      for (const [material, geos] of byMat) {
        const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false)
        if (!merged) continue
        const mesh = new THREE.Mesh(merged, material)
        mesh.receiveShadow = !material.transparent
        scene.add(mesh)
      }
    }

    // characters
    const player = buildCharacter(gender, cfg.name || 'You')
    const companion = buildCharacter(gender === 'male' ? 'female' : 'male', companionDisplayName())
    player.group.position.set(0, 0, 50)
    player.heading = Math.PI // face -z (towards the arch)
    // companion starts at the follow spot (player's left, slightly
    // behind) so she/he doesn't cross in front walking sideways
    companion.group.position.set(-1.05, 0, 50.5)
    companion.heading = Math.PI
    // stagger tag heights so the two names never overlap when close
    if (companion.label) companion.label.position.y = 2.52
    scene.add(player.group, companion.group)
    ;[player, companion].forEach((ch) => ch.group.traverse((o) => {
      if (o.isMesh && o.userData.cast) o.castShadow = true
    }))
    // chhota dil jo pakde hue haathon ke beech chamakta hai
    const joinedHeart = new THREE.Mesh(heartGeometry(0.34),
      mat(0xff5c9e, { emissive: 0xd6336c, emissiveIntensity: 0.9, transparent: true, opacity: 0.95 }))
    joinedHeart.visible = false
    scene.add(joinedHeart)

    // open red ring box (hidden until propose), held out like the reference
    const ring = new THREE.Group()
    const boxM = mat(0xb3122e, { roughness: 0.35 })
    const cushion = mat(0xfff6ec, { roughness: 0.9 })
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.13, 0.3), boxM)
    base.position.y = 0.065; ring.add(base)
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.25), cushion)
    pad.position.y = 0.145; ring.add(pad)
    const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.13, -0.15); ring.add(lidPivot)
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.07), boxM)
    lid.position.set(0, 0.15, -0.035); lidPivot.add(lid)
    const lidInner = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.02), cushion)
    lidInner.position.set(0, 0.15, 0.012); lidPivot.add(lidInner)
    lidPivot.rotation.x = -1.85 // lid flipped open
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 10, 28),
      mat(0xffd700, { metalness: 0.95, roughness: 0.15 }))
    band.position.set(0, 0.23, 0.01); ring.add(band)
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.055),
      mat(0xffffff, { emissive: 0xcfe8ff, emissiveIntensity: 1.4, roughness: 0.1, metalness: 0.3 }))
    gem.position.set(0, 0.325, 0.01); ring.add(gem)
    const sparkle = new THREE.PointLight(0xfff0c0, 2.0, 2.6, 2)
    sparkle.position.set(0, 0.45, 0.15); ring.add(sparkle)
    const gemGlow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }))
    gemGlow.scale.setScalar(0.34); gemGlow.position.set(0, 0.34, 0.05); ring.add(gemGlow)
    const sparkCount = 30
    const sparkPos = new Float32Array(sparkCount * 3)
    for (let k = 0; k < sparkCount; k++) {
      const a = Math.random() * Math.PI * 2, r = 0.12 + Math.random() * 0.3
      sparkPos[k * 3] = Math.cos(a) * r
      sparkPos[k * 3 + 1] = 0.3 + (Math.random() - 0.5) * 0.4
      sparkPos[k * 3 + 2] = Math.sin(a) * r
    }
    const sparkGeo = new THREE.BufferGeometry()
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3))
    const ringSparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
      color: 0xfff3c0, size: 0.045, map: glowTexture(), transparent: true,
      opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    ring.add(ringSparks)
    ring.visible = false
    scene.add(ring)

    // hearts burst pool
    const burst = []
    for (let k = 0; k < 42; k++) {
      const h = new THREE.Mesh(heartGeometry(0.3),
        mat([0xff5c9e, 0xff8fbf, 0xffd166][k % 3], { emissive: 0xd6336c, emissiveIntensity: 0.6, transparent: true }))
      h.visible = false
      scene.add(h)
      burst.push({ h, v: new THREE.Vector3(), life: 0 })
    }
    const fireBurst = (origin, n = 26) => {
      burst.slice(0, n).forEach((b) => {
        b.h.visible = true
        b.h.position.copy(origin)
        b.h.scale.setScalar(0.6 + Math.random() * 0.9)
        b.h.material.opacity = 1
        const a = Math.random() * Math.PI * 2
        b.v.set(Math.cos(a) * (1 + Math.random() * 2.4), 2.4 + Math.random() * 2.6, Math.sin(a) * (1 + Math.random() * 2.4))
        b.life = 1.6 + Math.random() * 0.8
      })
    }

    // ---- game state ----
    const S = {
      stage: 'walk', t: 0,
      fromP: new THREE.Vector3(), fromC: new THREE.Vector3(),
      bubbleIdx: 0, bubbleCd: 6, near: false,
      carrying: false, holding: false, hugT: 0, hugHeartCd: 0, roomId: 'lobby', carryHeartCd: 0,
      camYaw: 0, camPitch: 0.4, camYawT: 0, camPitchT: 0.4, camDist: 6.3, dragging: false, frameMs: 16,
      quality: 0, qualityT: 0,
    }
    api.current.setScreen = (mode, n = 0) => {
      drawBigScreen(screenTex.image, mode, n)
      screenTex.needsUpdate = true
    }
    api.current.toggleCarry = () => {
      if (S.stage !== 'walk' || S.hugT > 0) return
      if (S.holding) { S.holding = false; setHolding(false) }
      S.carrying = !S.carrying
      setCarrying(S.carrying)
      if (S.carrying) {
        setBubble('Arey! Godi me utha liya 🤗 Kitna pyaara lag raha hai!')
        fireBurst(companion.group.position.clone().add(new THREE.Vector3(0, 2, 0)), 16)
      } else {
        companion.group.position.set(
          player.group.position.x + Math.cos(player.heading) * 1.4, 0,
          player.group.position.z - Math.sin(player.heading) * 1.4)
        companion.group.rotation.set(0, companion.heading, 0); companion.shadow.visible = true; if (companion.label) companion.label.visible = true
        setBubble('Neeche utar gayi… phir utha lena kabhi 🤭')
      }
    }
    api.current.toggleHold = () => {
      if (S.stage !== 'walk' || S.hugT > 0) return
      if (S.carrying) { S.carrying = false; setCarrying(false); companion.group.rotation.set(0, companion.heading, 0); companion.shadow.visible = true; if (companion.label) companion.label.visible = true }
      S.holding = !S.holding
      setHolding(S.holding)
      if (S.holding) {
        setBubble('Haath pakad liya 🤝 Ab kahin nahi jaane dungi/dunga!')
        fireBurst(companion.group.position.clone().add(new THREE.Vector3(0, 1.8, 0)), 14)
      } else setBubble('Haath chhod diya… paas hi rahunga/rahungi 🥺')
    }
    api.current.hug = () => {
      if (S.stage !== 'walk' || S.carrying || S.hugT > 0) return
      if (S.holding) { S.holding = false; setHolding(false) }
      S.hugT = 2.6; S.hugHeartCd = 0
      setBubble('Gale lag jao 🫂 Kitna sukoon hai yahan…')
      fireBurst(player.group.position.clone().add(new THREE.Vector3(0, 2.1, 0)), 22)
    }
    api.current.startPropose = () => {
      if (S.stage !== 'walk') return
      if (S.carrying) { S.carrying = false; setCarrying(false); companion.group.rotation.set(0, companion.heading, 0); companion.shadow.visible = true; if (companion.label) companion.label.visible = true }
      S.holding = false; setHolding(false); S.hugT = 0
      S.stage = 'propose'; S.t = 0
      S.fromP.copy(player.group.position)
      S.fromC.copy(companion.group.position)
      setStage('propose')
      api.current.setScreen && api.current.setScreen('ask', 0)
      setNoCount(0); setNoPos(null)
      setBubble('')
    }
    api.current.answerYes = () => {
      if (S.stage !== 'ask') return
      S.stage = 'kissask'; S.t = 0
      setStage('kissask')
      api.current.setScreen && api.current.setScreen('forever', 0)
      setKissNoCount(0); setKissNoPos(null)
      setBubble('Yesss! 💍 Ab ek aur chhota sa sawaal…')
      ring.visible = false
      fireBurst(new THREE.Vector3(0, 2.4, -49.3), 26)
      fireBurst(new THREE.Vector3(0, 3.2, -49.3), 20)
    }
    api.current.kissYes = () => {
      if (S.stage !== 'kissask') return
      S.stage = 'kiss'; S.t = 0
      setStage('kiss')
      setBubble('')
      fireBurst(new THREE.Vector3(0, 2.6, -49.3), 26)
    }
    api.current.teleport = (z) => {
      player.group.position.set(0, 0, z); player.heading = Math.PI
      companion.group.position.set(-1.05, 0, z + 0.5); companion.heading = Math.PI
      player.vel.set(0, 0); companion.vel.set(0, 0)
      S.camYaw = S.camYawT = 0; S.camPitch = S.camPitchT = 0.4; S.camDist = 6.3
      camPos.set(0, 5.9, z + 7.3)
    }
    api.current.setCamera = (yaw, pitch, dist) => {
      S.camYaw = S.camYawT = yaw
      if (pitch !== undefined) S.camPitch = S.camPitchT = pitch
      if (dist !== undefined) S.camDist = dist
      const cp = Math.cos(S.camPitch)
      camPos.set(
        player.group.position.x + Math.sin(yaw) * cp * S.camDist,
        Math.max(0.7, 1.7 + Math.sin(S.camPitch) * S.camDist),
        player.group.position.z + Math.cos(yaw) * cp * S.camDist)
    }
    api.current.perf = () => ({
      fps: S.frameMs > 0 ? Math.round(1000 / S.frameMs) : 0,
      frameMs: Math.round(S.frameMs * 10) / 10,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles, quality: S.quality,
    })
    api.current.cameraState = () => ({
      yaw: S.camYaw, pitch: S.camPitch,
      px: player.group.position.x, pz: player.group.position.z,
      heading: player.heading, carrying: S.carrying, holding: S.holding,
      cx: companion.group.position.x, cz: companion.group.position.z,
      companionHeading: companion.heading,
      pvx: player.vel.x, pvz: player.vel.y, cvx: companion.vel.x, cvz: companion.vel.y,
      pRotY: player.group.rotation.y, cRotY: companion.group.rotation.y,
      pBodyRotY: player.body.rotation.y, cBodyRotY: companion.body.rotation.y,
      cHeadRotY: companion.head.rotation.y, stage: S.stage,
      cEyeDz: (() => { const v = new THREE.Vector3(); companion.eyes[0].getWorldPosition(v); return v.z - companion.group.position.z })(),
      pEyeDz: (() => { const v = new THREE.Vector3(); player.eyes[0].getWorldPosition(v); return v.z - player.group.position.z })(),
    })
    window.__babuMuseum = api.current
    api.current.reset = () => {
      S.stage = 'walk'; S.t = 0
      ring.visible = false
      S.carrying = false; setCarrying(false); companion.group.rotation.set(0, companion.heading, 0); companion.shadow.visible = true; if (companion.label) companion.label.visible = true
      S.holding = false; setHolding(false); S.hugT = 0
      player.group.position.set(0, 0, -40)
      player.heading = Math.PI
      companion.group.position.set(-1.05, 0, -39.5); companion.heading = Math.PI
      setStage('walk')
      setNoCount(0); setNoPos(null)
      setBubble('Phir se ghumte hain! 💖')
    }

    const keys = {}
    const onKey = (down) => (e) => {
      const k = e.key.toLowerCase()
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault()
      keys[k] = down
    }
    const kd = onKey(true), ku = onKey(false)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)

    // touch/mouse drag = camera orbit (character nahi hilta)
    const cvs = renderer.domElement
    let dragId = null, lastX = 0, lastY = 0
    const onDown = (e) => {
      if (S.stage !== 'walk') return
      dragId = e.pointerId; lastX = e.clientX; lastY = e.clientY
      S.dragging = true
      cvs.setPointerCapture && cvs.setPointerCapture(e.pointerId)
      setCamHint(false)
    }
    const onMove = (e) => {
      if (dragId !== e.pointerId || S.stage !== 'walk') return
      const dx = e.clientX - lastX, dy = e.clientY - lastY
      lastX = e.clientX; lastY = e.clientY
      S.camYawT -= dx * 0.0052
      S.camPitchT = THREE.MathUtils.clamp(S.camPitchT + dy * 0.0042, -0.16, 1.05)
    }
    const onUp = (e) => { if (dragId === e.pointerId) { dragId = null; S.dragging = false } }
    cvs.addEventListener('pointerdown', onDown)
    cvs.addEventListener('pointermove', onMove)
    cvs.addEventListener('pointerup', onUp)
    cvs.addEventListener('pointercancel', onUp)

    const clock = new THREE.Clock()
    const camPos = new THREE.Vector3(0, 5.9, 57.3)
    let raf = 0
    const tmp = new THREE.Vector3()

    const tick = () => {
      raf = requestAnimationFrame(tick)
      const rawDt = clock.getDelta()
      S.frameMs = S.frameMs * 0.92 + Math.min(rawDt * 1000, 100) * 0.08
      const dt = Math.min(rawDt, 0.05)
      S.qualityT += rawDt
      if (S.qualityT > 2.5) {
        S.qualityT = 0
        if (S.frameMs > 27 && S.quality < 2) {
          S.quality++
          renderer.setPixelRatio(S.quality === 1 ? 1.2 : 1)
          if (S.quality === 2) {
            sun.shadow.mapSize.set(512, 512)
            if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null }
          }
          resize()
        }
      }
      const t = clock.elapsedTime
      const P = player.group.position
      const C = companion.group.position
      let pSpeed = 0, cSpeed = 0

      if (S.stage === 'walk' && S.hugT > 0) {
        S.hugT -= dt
        const fx = Math.sin(player.heading), fz = Math.cos(player.heading)
        const tx = P.x + fx * 0.56, tz = P.z + fz * 0.56
        C.x += (tx - C.x) * (1 - Math.exp(-dt * 6))
        C.z += (tz - C.z) * (1 - Math.exp(-dt * 6))
        companion.heading = lerpAngle(companion.heading, player.heading + Math.PI, 1 - Math.exp(-dt * 6))
        S.hugHeartCd -= dt
        if (S.hugHeartCd <= 0) { S.hugHeartCd = 0.7; fireBurst(new THREE.Vector3(P.x, 2.2, P.z), 6) }
        if (S.hugT <= 0) setBubble('Bas, ab haath pakad ke chalte hain 🤝')
      } else if (S.stage === 'walk') {
        const fwdIn = input.current.fwd +
          ((keys.w || keys.arrowup) ? 1 : 0) - ((keys.s || keys.arrowdown) ? 1 : 0)
        const strafeIn = input.current.strafe +
          ((keys.d || keys.arrowright) ? 1 : 0) - ((keys.a || keys.arrowleft) ? 1 : 0)
        // Gamepad = screen directions, camera ke hisaab se:
        // ▲ camera se door (peeth dikhe), ▼ camera ki taraf (munh dikhe),
        // ◀ screen-left, ▶ screen-right — character usi taraf munh karke chale.
        // Camera ghumana sirf screen-drag se hota hai.
        const mv = THREE.MathUtils.clamp(fwdIn, -1, 1)
        const st = THREE.MathUtils.clamp(strafeIn, -1, 1)
        const prevZ = P.z
        // smooth acceleration / deceleration (no instant start-stop)
        const MAXV = 3.1
        // camera forward (away from camera) and screen-right, on XZ plane
        const fxv = -Math.sin(S.camYaw), fzv = -Math.cos(S.camYaw)
        const rxv = Math.cos(S.camYaw), rzv = -Math.sin(S.camYaw)
        let tvx = (fxv * mv + rxv * st) * MAXV
        let tvz = (fzv * mv + rzv * st) * MAXV
        const tvLen = Math.hypot(tvx, tvz)
        if (tvLen > MAXV) { tvx *= MAXV / tvLen; tvz *= MAXV / tvLen }
        const accel = mv !== 0 ? 7.5 : 10
        const vk = 1 - Math.exp(-dt * accel)
        player.vel.x += (tvx - player.vel.x) * vk
        player.vel.y += (tvz - player.vel.y) * vk
        pSpeed = Math.hypot(player.vel.x, player.vel.y)
        if (pSpeed > 0.05) {
          const moveHeading = Math.atan2(player.vel.x, player.vel.y)
          // turn fast, and only move at full speed once facing the
          // movement direction — pehle mudo, phir chalo (ulta nahi)
          player.heading = lerpAngle(player.heading, moveHeading, 1 - Math.exp(-dt * 12))
          const align = facingAlign(player.heading, moveHeading)
          P.x += player.vel.x * dt * align
          P.z += player.vel.y * dt * align
          pSpeed *= align
        }
        P.x = THREE.MathUtils.clamp(P.x, -W / 2 + 1.6, W / 2 - 1.6)
        P.z = THREE.MathUtils.clamp(P.z, -D / 2 + 2.2, D / 2 - 1.8)
        // divider walls: door gap only in the middle
        for (const dz of doorZs) {
          if (Math.abs(P.x) > 2.25 && ((prevZ > dz && P.z <= dz) || (prevZ < dz && P.z >= dz))) {
            P.z = prevZ > dz ? dz + 0.45 : dz - 0.45
          }
        }
        // room change toast + line
        const rm = roomAt(P.z)
        if (rm.id !== S.roomId) {
          S.roomId = rm.id; setRoom(rm); setBubble(rm.line); S.bubbleCd = 8
        }
        for (const c of colliders) {
          const dx = P.x - c.x, dz = P.z - c.z
          const d2 = dx * dx + dz * dz
          if (d2 < c.r * c.r && d2 > 0.0001) {
            const d = Math.sqrt(d2)
            P.x = c.x + (dx / d) * c.r
            P.z = c.z + (dz / d) * c.r
          }
        }
        if (S.carrying) {
          // godi me (bridal carry): shareer player ki baahon ke aade,
          // sir player ke left kandhe paas, taangein right taraf
          const fx = Math.sin(player.heading), fz = Math.cos(player.heading)
          const rx = Math.cos(player.heading), rz = -Math.sin(player.heading) // player right
          // companion local axes in world: Y (sir ki taraf) = player left,
          // Z (seena) = upar + player ki taraf jhuka, X = Y x Z
          const yA = new THREE.Vector3(-rx, 0.22, -rz).normalize()
          const zA = new THREE.Vector3(-fx * 0.42, 1, -fz * 0.42).normalize()
          const xA = new THREE.Vector3().crossVectors(yA, zA).normalize()
          zA.crossVectors(xA, yA).normalize()
          const m = new THREE.Matrix4().makeBasis(xA, yA, zA)
          companion.group.quaternion.slerp(
            new THREE.Quaternion().setFromRotationMatrix(m), 1 - Math.exp(-dt * 7))
          // group origin pairon par hai: center se sir-opposite offset
          const cx = P.x + fx * 0.42 + rx * 0.3, cz = P.z + fz * 0.42 + rz * 0.3
          C.x = cx - yA.x * 1.02
          C.z = cz - yA.z * 1.02
          C.y = 1.3 - yA.y * 1.02 + Math.sin(t * 2.4) * 0.03 +
            (pSpeed > 0.2 ? Math.abs(Math.cos(player.phase)) * 0.04 : 0)
          companion.vel.set(0, 0)
          cSpeed = 0
          S.carryHeartCd -= dt
          if (S.carryHeartCd <= 0) {
            S.carryHeartCd = 1.6
            fireBurst(new THREE.Vector3(C.x, 2.4, C.z), 5)
          }
        } else {
        // companion follows at player's right side, looking at pictures
        const sideX = Math.cos(player.heading), sideZ = -Math.sin(player.heading)
        const sideDist = S.holding ? 0.52 : 1.05
        const backDist = S.holding ? 0 : 0.5
        tmp.set(P.x + sideX * sideDist - Math.sin(player.heading) * backDist, 0,
          P.z + sideZ * sideDist - Math.cos(player.heading) * backDist)
        const dist = Math.hypot(tmp.x - C.x, tmp.z - C.z)
        if (S.holding && dist <= 3) {
          const hk = 1 - Math.exp(-dt * 6)
          const prevCx = C.x, prevCz = C.z
          C.x += (tmp.x - C.x) * hk; C.z += (tmp.z - C.z) * hk
          // haath pakde hue saathi hamesha player ki disha me face kare
          companion.heading = lerpAngle(companion.heading, player.heading, 1 - Math.exp(-dt * 12))
          cSpeed = dt > 0 ? Math.hypot(C.x - prevCx, C.z - prevCz) / dt : pSpeed
        } else if (dist > 14) { C.x = tmp.x; C.z = tmp.z; companion.vel.set(0, 0) } // door par atke to catch-up
        else {
          // critically-damped style follow: velocity eases toward target
          const want = dist > 0.12 ? Math.min(5.6, dist * 2.6) : 0
          const ang = Math.atan2(tmp.x - C.x, tmp.z - C.z)
          const tvx = Math.sin(ang) * want, tvz = Math.cos(ang) * want
          const ck2 = 1 - Math.exp(-dt * 5.5)
          companion.vel.x += (tvx - companion.vel.x) * ck2
          companion.vel.y += (tvz - companion.vel.y) * ck2
          cSpeed = Math.hypot(companion.vel.x, companion.vel.y)
          if (cSpeed > 0.08) {
            const moveHeading = Math.atan2(companion.vel.x, companion.vel.y)
            companion.heading = lerpAngle(companion.heading,
              moveHeading, 1 - Math.exp(-dt * 12))
            const align = facingAlign(companion.heading, moveHeading)
            C.x += companion.vel.x * dt * align
            C.z += companion.vel.y * dt * align
            cSpeed *= align
          }
          if (S.holding && dist <= 0.6) {
            companion.heading = lerpAngle(companion.heading, player.heading, 1 - Math.exp(-dt * 12))
          } else if (cSpeed <= 0.08 && pSpeed < 0.2) {
          // idle: gaze at nearest framed picture
          let best = null, bd = 1e9
          for (const f of frameSpots) {
            const d = Math.hypot(f.x - C.x, f.z - C.z)
            if (d < bd) { bd = d; best = f }
          }
          if (best && bd < 9) {
            companion.heading = lerpAngle(companion.heading,
              Math.atan2(best.x - C.x, best.z - C.z), 1 - Math.exp(-dt * 2.5))
          }
          }
        }
        C.x = THREE.MathUtils.clamp(C.x, -W / 2 + 1.4, W / 2 - 1.4)
        C.z = THREE.MathUtils.clamp(C.z, -D / 2 + 2, D / 2 - 1.6)
        }

        // near the arch?
        const near = Math.hypot(P.x - 0, P.z + 49.3) < 5.2
        if (near !== S.near) { S.near = near; setNearArch(near) }
        // companion speech near pictures
        S.bubbleCd -= dt
        if (S.bubbleCd <= 0) {
          let bd = 1e9
          for (const f of frameSpots) bd = Math.min(bd, Math.hypot(f.x - C.x, f.z - C.z))
          if (bd < 7.5) {
            setBubble(LINES[S.bubbleIdx % LINES.length])
            S.bubbleIdx++
            S.bubbleCd = 7
          } else S.bubbleCd = 1.5
        }
      } else if (S.stage === 'propose' || S.stage === 'ask' || S.stage === 'kissask' || S.stage === 'kiss' || S.stage === 'done') {
        S.t += Math.min(rawDt, 0.25) // sequence runs in real time even on slow GPUs
        const ease = (v) => 1 - Math.pow(1 - THREE.MathUtils.clamp(v, 0, 1), 3)
        // proposer hamesha male character (reference jaisa), partner female
        const PR = gender === 'male' ? player : companion
        const PT = gender === 'male' ? companion : player
        const PP = PR.group.position, PC = PT.group.position
        const fromPR = gender === 'male' ? S.fromP : S.fromC
        const fromPT = gender === 'male' ? S.fromC : S.fromP
        if (S.stage === 'propose') {
          const k = ease(S.t / 1.1)
          PP.lerpVectors(fromPR, tmp.set(-0.95, 0.28, -49.3), k)
          PC.lerpVectors(fromPT, tmp.set(0.95, 0.28, -49.3), k)
          PR.heading = lerpAngle(PR.heading, Math.PI / 2, 1 - Math.exp(-dt * 5))
          PT.heading = lerpAngle(PT.heading, -Math.PI / 2, 1 - Math.exp(-dt * 5))
          pSpeed = cSpeed = k < 1 ? 2.5 : 0
          if (S.t > 1.15) {
            // kneel + ring appears
            const kk = ease((S.t - 1.15) / 0.6)
            PR.group.position.y = 0.28 - kk * 0.56
            // aage wali taang: ghutna muda, paon zameen par
            PR.legR.rotation.x = -1.52 * kk
            PR.shinR.rotation.x = 1.52 * kk
            // peeche wali taang: ghutna zameen par, panja muda hua
            PR.legL.rotation.x = 0.66 * kk
            PR.shinL.rotation.x = 1.28 * kk
            // dono baahein aage, khula ring box pakde hue
            PR.armR.rotation.x = -1.18 * kk; PR.armR.rotation.z = -0.1 * kk // ek haath aage, ring box
            PR.armL.rotation.x = 0.42 * kk; PR.armL.rotation.z = 0.3 * kk // dusra haath peeche ghutne par
            PR.foreR.rotation.x = -0.18 * kk; PR.foreL.rotation.x = -0.5 * kk
            PR.head.rotation.x = -0.14 * kk
            ring.visible = true
            ring.position.set(-0.95 + 0.78, 1.1 + Math.sin(t * 2.4) * 0.02, -49.3)
            ring.rotation.y = Math.PI / 2
            ring.scale.setScalar(0.25 + kk * 0.37)
            // saathi khada, haath hairani se seene ke paas
            PT.armL.rotation.x = -0.85 * kk; PT.armR.rotation.x = -0.85 * kk
            PT.armL.rotation.z = 0.38 * kk; PT.armR.rotation.z = -0.38 * kk
            PT.foreL.rotation.x = -2.25 * kk; PT.foreR.rotation.x = -2.25 * kk // haath munh par, hairani
            PT.group.position.y = 0.28 + Math.abs(Math.sin(t * 5)) * 0.05 * kk
            if (S.t > 1.2 && !S.burst1) {
              S.burst1 = true
              fireBurst(new THREE.Vector3(0, 2.2, -49.3), 26)
            }
          }
          if (S.t > 2.4) {
            // kneel + ring done — ab Yes/No wala sawaal, Yes tak yahin ruko
            S.stage = 'ask'; S.t = 0
            setStage('ask')
            setBubble('please say yes 🥺💍')
          }
        } else if (S.stage === 'ask') {
          // ghutno par baithe raho, ring chamakti rahe, saathi khushi se uchhle
          PP.set(-0.95, -0.28, -49.3)
          PC.set(0.95, 0.28 + Math.abs(Math.sin(t * 5)) * 0.04, -49.3)
          ring.visible = true
          ring.position.set(-0.95 + 0.78, 1.1 + Math.sin(t * 2.4) * 0.02, -49.3)
          ring.rotation.y = Math.PI / 2
          ring.scale.setScalar(0.62)
          if (Math.random() < dt * 0.7) fireBurst(new THREE.Vector3(0, 2.4, -49.3), 6)
        } else if (S.stage === 'kissask') {
          // khade hokar ek dusre ko dekho, kiss prompt ka intezaar
          const k = ease(S.t / 0.8)
          PP.set(-0.95 + k * 0.35, 0.28 - (1 - k) * 0.56, -49.3)
          PC.set(0.95 - k * 0.35, 0.28 + Math.abs(Math.sin(t * 3.4)) * 0.03, -49.3)
          PR.legL.rotation.x *= 0.86; PR.legR.rotation.x *= 0.86
          PR.shinL.rotation.x *= 0.86; PR.shinR.rotation.x *= 0.86
          PR.armR.rotation.x = -0.75; PR.armL.rotation.x = -0.75
          PR.armL.rotation.z = 0.3; PR.armR.rotation.z = -0.3
          PR.foreL.rotation.x = -0.4; PR.foreR.rotation.x = -0.4
          PT.armL.rotation.x = -0.75; PT.armR.rotation.x = -0.75
          PT.armL.rotation.z = 0.3; PT.armR.rotation.z = -0.3
          PT.foreL.rotation.x = -0.4; PT.foreR.rotation.x = -0.4
          PR.head.rotation.z = 0.16 * k
          PT.head.rotation.z = -0.16 * k
          if (Math.random() < dt * 1.2) fireBurst(new THREE.Vector3(0, 2.5, -49.3), 6)
        } else if (S.stage === 'kiss') {
          const k = ease(S.t / 1.0)
          PP.set(-0.6 + k * 0.28, 0.28 + Math.sin(Math.min(S.t, 1) * Math.PI) * 0.05, -49.3)
          PC.set(0.6 - k * 0.28, 0.28, -49.3)
          PR.legL.rotation.x *= 0.9; PR.legR.rotation.x *= 0.9
          PR.shinL.rotation.x *= 0.9; PR.shinR.rotation.x *= 0.9
          PR.armR.rotation.x = -1.0 * k; PR.armL.rotation.x = -1.0 * k
          PR.foreL.rotation.x = -0.55 * k; PR.foreR.rotation.x = -0.55 * k
          PT.armL.rotation.x = -1.0 * k
          PT.armR.rotation.x = -1.0 * k
          PT.foreL.rotation.x = -0.55 * k; PT.foreR.rotation.x = -0.55 * k
          PR.head.rotation.z = 0.32 * k
          PT.head.rotation.z = -0.32 * k
          PR.head.rotation.x = 0.12 * k
          PT.head.rotation.x = 0.12 * k
          if (S.t > 1.1 && Math.random() < dt * 2.2) {
            fireBurst(new THREE.Vector3(0, 2.5, -49.3), 10)
          }
          if (S.t > 2.9) {
            S.stage = 'done'; S.t = 0
            setStage('done')
            fireBurst(new THREE.Vector3(0, 3, -49.3), 26)
          }
        } else {
          // done: gentle sway, holding each other
          PR.head.rotation.z = 0.18 + Math.sin(t * 1.4) * 0.05
          PT.head.rotation.z = -0.18 - Math.sin(t * 1.4) * 0.05
          PP.y = 0.28 + Math.sin(t * 1.8) * 0.02
          PC.y = 0.28 + Math.sin(t * 1.8 + 0.4) * 0.02
        }
      }

      if (S.stage === 'walk') {
        animateWalk(player, pSpeed, dt, t)
        if (S.carrying) {
          // player ki baahein: ek peeth ke neeche, dusri ghutno ke neeche
          player.armL.rotation.x = -0.48; player.armL.rotation.z = 0.22
          player.armR.rotation.x = -0.48; player.armR.rotation.z = -0.22
          player.foreL.rotation.x = -1.02; player.foreR.rotation.x = -1.02
          player.head.rotation.x = 0.14 // saathi ki taraf pyaar se dekho
          companion.shadow.visible = false
          if (companion.label) companion.label.visible = false
          // taangein ghutno se mudi, pindliyaan neeche latki hui
          companion.legL.rotation.x = -0.12 + Math.sin(t * 2.6) * 0.05
          companion.legR.rotation.x = -0.05 - Math.sin(t * 2.6) * 0.05
          companion.shinL.rotation.x = 1.28 + Math.sin(t * 2.6) * 0.1
          companion.shinR.rotation.x = 1.38 - Math.sin(t * 2.6) * 0.1
          companion.legL.rotation.z = 0.03; companion.legR.rotation.z = -0.03
          // ek baanh player ke gale ke gird, dusri seene par
          companion.armL.rotation.x = -1.65; companion.armL.rotation.z = 0.85
          companion.foreL.rotation.x = -1.25
          companion.armR.rotation.x = -0.55; companion.armR.rotation.z = -0.5
          companion.foreR.rotation.x = -1.05
          companion.head.rotation.x = 0.42 // sir uthakar player ko dekho
          companion.head.rotation.z = Math.sin(t * 1.8) * 0.06
        } else if (S.hugT > 0) {
          companion.group.rotation.set(0, companion.heading, 0); companion.shadow.visible = true; if (companion.label) companion.label.visible = true
          // dono ki baahein ek dusre ke gird
          player.armL.rotation.x = -1.05; player.armR.rotation.x = -1.05
          player.armL.rotation.z = 0.42; player.armR.rotation.z = -0.42
          player.foreL.rotation.x = -0.55; player.foreR.rotation.x = -0.55
          companion.armL.rotation.x = -1.05; companion.armR.rotation.x = -1.05
          companion.armL.rotation.z = 0.42; companion.armR.rotation.z = -0.42
          companion.foreL.rotation.x = -0.55; companion.foreR.rotation.x = -0.55
          player.head.rotation.z = 0.22; companion.head.rotation.z = -0.22
          companion.group.position.y = Math.sin(t * 2) * 0.02
        } else {
          companion.group.rotation.set(0, companion.heading, 0); companion.shadow.visible = true; if (companion.label) companion.label.visible = true
          if (S.holding && pSpeed > 0.12) { companion.phase = player.phase; cSpeed = pSpeed }
          animateWalk(companion, cSpeed, dt, t + 2)
          if (S.holding) {
            // HAATH PAKDA: saathi player ke local +x side par hai, isliye
            // andar wali baahein player ki armR (+x) aur saathi ki armL
            // (-x) hain — pehle ulta pair uth raha tha, haath milte hi
            // nahi the. Dono beech ki taraf jhuk kar haath milati hain.
            const sway = Math.sin(t * 2.2) * 0.06
            player.armR.rotation.x = -0.18 + sway; player.armR.rotation.z = 0.36
            player.foreR.rotation.x = -0.22 + sway
            companion.armL.rotation.x = -0.18 + sway; companion.armL.rotation.z = -0.36
            companion.foreL.rotation.x = -0.22 + sway
            // bahar wali baahein aaram se jhoolti hain
            player.armL.rotation.z = -0.09
            companion.armR.rotation.z = 0.09
          } else {
            player.armL.rotation.z = -0.09; player.armR.rotation.z = 0.09
            companion.armL.rotation.z = -0.09; companion.armR.rotation.z = 0.09
          }
        }
      }
      // NOTE: rotation.set (poora euler), sirf rotation.y nahi — carry ke
      // quaternion ke baad euler (pi,0,pi) ban sakta hai aur rotation.y=pi
      // jodne se total identity ho jata tha: saathi camera ki taraf munh
      // karke ulta chalta dikhta tha. Yahi asal "ulta chalta hai" bug tha.
      player.group.rotation.set(0, player.heading, 0)
      if (!S.carrying) { companion.group.rotation.set(0, companion.heading, 0); companion.body.rotation.x = 0 }
      else companion.body.rotation.x = -0.16

      // pakde hue haathon ke beech dil
      joinedHeart.visible = S.stage === 'walk' && S.holding
      if (joinedHeart.visible) {
        joinedHeart.position.set((P.x + C.x) / 2, 1.04 + Math.sin(t * 3) * 0.04, (P.z + C.z) / 2)
        joinedHeart.rotation.y = t * 2.2
        joinedHeart.scale.setScalar(0.85 + Math.sin(t * 4) * 0.12)
      }

      // key light character ke saath chale taaki shadow hamesha crisp rahe
      sun.position.set(P.x + 9, 15, P.z + 7)
      sun.target.position.set(P.x, 0, P.z)
      // rim light camera ke opposite se — kinare chamkein, character background se alag dikhe
      const camDirX = Math.sin(S.camYaw), camDirZ = Math.cos(S.camYaw)
      rim.position.set(P.x - camDirX * 7, 4.6, P.z - camDirZ * 7)
      rim.target.position.set(P.x, 1.5, P.z)
      charKey.position.set(P.x + camDirX * 3.2, 3.1, P.z + camDirZ * 3.2)
      // fountain shimmer + girti boondein
      water.material.opacity = 0.82 + Math.sin(t * 3.1) * 0.08
      water.scale.setScalar(1 + Math.sin(t * 2.2) * 0.012)
      const dp = dropGeo.attributes.position
      for (let k = 0; k < dropCount; k++) {
        let y = dp.getY(k) - dt * (1.5 + (k % 5) * 0.22)
        if (y < 0.86) y = 2.75
        dp.setY(k, y)
      }
      dp.needsUpdate = true
      dust.rotation.y = Math.sin(t * 0.05) * 0.02
      dust.position.y = Math.sin(t * 0.4) * 0.12
      if (ring.visible) {
        ringSparks.rotation.y = t * 2.6
        ringSparks.material.opacity = 0.65 + Math.sin(t * 7) * 0.35
        gemGlow.material.opacity = 0.45 + Math.sin(t * 5.2) * 0.2
        gem.rotation.y = t * 1.8
      }
      // palak jhapakna + saathi ko dekhna (idle / haath pakde hue)
      for (const [ch, other] of [[player, companion], [companion, player]]) {
        const cyc = (t + ch.blinkOff) % 3.7
        const lid = cyc < 0.13 ? Math.sin((cyc / 0.13) * Math.PI) : 0
        ch.eyes.forEach((e) => { e.scale.y = 1 - lid * 0.88 })
        const wantLook = S.stage !== 'walk' || S.hugT > 0 || S.carrying || (S.holding && pSpeed < 0.2) || pSpeed < 0.05
        let targetYaw = 0
        if (wantLook && !S.carrying) {
          const dx = other.group.position.x - ch.group.position.x
          const dz = other.group.position.z - ch.group.position.z
          let d = Math.atan2(dx, dz) - ch.heading
          d = Math.atan2(Math.sin(d), Math.cos(d))
          targetYaw = THREE.MathUtils.clamp(d, -0.4, 0.4)
        }
        ch.head.rotation.y += (targetYaw - ch.head.rotation.y) * (1 - Math.exp(-dt * 4))
      }

      // ambient animation
      bigHeart.scale.setScalar(1 + Math.sin(t * 2.2) * 0.045)
      bigHeart.rotation.y = Math.sin(t * 0.7) * 0.14
      for (const f of floaters) {
        f.h.position.y = f.base + Math.sin(t * f.sp + f.ph) * 0.45
        f.h.rotation.y = t * 0.8 + f.ph
      }
      const pp = petalGeo.attributes.position
      for (let k = 0; k < petalCount; k++) {
        let y = pp.getY(k) - dt * 0.55
        if (y < 0.1) y = H - 0.3
        pp.setY(k, y)
        pp.setX(k, pp.getX(k) + Math.sin(t * 1.3 + k) * dt * 0.25)
      }
      pp.needsUpdate = true
      for (const b of burst) {
        if (!b.h.visible) continue
        b.life -= dt
        if (b.life <= 0) { b.h.visible = false; continue }
        b.v.y -= dt * 1.1
        b.h.position.addScaledVector(b.v, dt)
        b.h.rotation.y += dt * 3
        b.h.material.opacity = Math.min(1, b.life)
      }

      // camera
      let desired, look
      if (S.stage === 'walk') {
        // orbit camera: drag se yaw/pitch, character bina hile aas-paas dekho
        const ck = 1 - Math.exp(-dt * 9)
        S.camYaw = lerpAngle(S.camYaw, S.camYawT, ck)
        S.camPitch += (S.camPitchT - S.camPitch) * ck
        const dist = S.camDist
        const cp = Math.cos(S.camPitch), sp = Math.sin(S.camPitch)
        desired = new THREE.Vector3(
          P.x + Math.sin(S.camYaw) * cp * dist,
          Math.max(0.7, 1.7 + sp * dist),
          P.z + Math.cos(S.camYaw) * cp * dist)
        desired.x = THREE.MathUtils.clamp(desired.x, -W / 2 + 1.0, W / 2 - 1.0)
        desired.z = THREE.MathUtils.clamp(desired.z, -D / 2 + 1.0, D / 2 - 0.7)
        desired.y = Math.min(desired.y, H - 0.6)
        look = new THREE.Vector3(P.x, 1.32, P.z)
      } else {
        // side view jaisa reference me hai: dono + peeche badi screen
        desired = new THREE.Vector3(5.9 + Math.sin(t * 0.18) * 0.3, 1.9, -46.6)
        look = new THREE.Vector3(-0.2, 1.25, -49.3)
      }
      camPos.lerp(desired, 1 - Math.exp(-dt * (S.stage === 'walk' ? 2.6 : 1.6)))
      camera.position.copy(camPos)
      camera.lookAt(look)
      renderer.render(scene, camera)
    }
    tick()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('orientationchange', resize)
      document.removeEventListener('fullscreenchange', resize)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
      cvs.removeEventListener('pointerdown', onDown)
      cvs.removeEventListener('pointermove', onMove)
      cvs.removeEventListener('pointerup', onUp)
      cvs.removeEventListener('pointercancel', onUp)
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose()
        if (o.material) {
          const ms = Array.isArray(o.material) ? o.material : [o.material]
          ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose() })
        }
      })
      renderer.dispose()
      if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gender])

  const hold = (key, val) => ({
    onPointerDown: (e) => { e.preventDefault(); input.current[key] = val },
    onPointerUp: () => { input.current[key] = 0 },
    onPointerLeave: () => { input.current[key] = 0 },
    onPointerCancel: () => { input.current[key] = 0 },
    onContextMenu: (e) => e.preventDefault(),
  })

  return (
    <section className="museum-full">
      <div className="museum-wrap">
        {onBack && <button className="museum-exit" onClick={onBack} aria-label="Museum se peeche jao">←</button>}
        <button className="museum-skip" onClick={onDone} aria-label="Aakhri page par jao">Aakhri page ❤️</button>
        <div className="museum-rooms" aria-label={'Abhi: ' + room.label}>
          {ROOMS.map((r) => (
            <span key={r.id} className={'room-dot' + (r.id === room.id ? ' on' : '')}
              title={r.label}>{r.label.split(' ')[0]}</span>
          ))}
        </div>
        <motion.div key={room.id} className="museum-room-toast"
          initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          {room.label}
        </motion.div>
        <div className="museum-canvas" ref={mountRef} />
        {bubble && (stage === 'walk' || stage === 'ask' || stage === 'kissask') && (
          <motion.div key={bubble} className={'museum-bubble' + (stage === 'ask' || stage === 'kissask' ? ' ask' : '')}
            initial={{ opacity: 0, y: -8, scale: 0.92 }} animate={{ opacity: 1, y: 0, scale: 1 }}>
            <b>{companionName}:</b> {bubble}
          </motion.div>
        )}
        {stage === 'propose' && (
          <motion.div className="museum-overlay-text" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
            Ek sawaal hai… 💍
          </motion.div>
        )}
        {stage === 'ask' && (
          <div className="marry-overlay">
            <motion.div className="marry-card" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }}>
              <span className="marry-q">💍 {cfg.name ? cfg.name + ', ' : ''}Will you marry me?</span>
              <span className="marry-sub">{companionName} jawab ka intezaar kar raha hai… 🥺</span>
            </motion.div>
            <div className="marry-actions">
              <button className="marry-yes" data-testid="marry-yes"
                style={{ transform: 'scale(' + Math.min(1.9, 1 + noCount * 0.16) + ')' }}
                onClick={() => api.current.answerYes && api.current.answerYes()}>
                Yes ❤️
              </button>
              {!noPos && (
                <button className="marry-no" data-testid="marry-no"
                  onClick={() => {
                    if (noCount >= NO_LABELS.length - 1) {
                      api.current.answerYes && api.current.answerYes()
                      return
                    }
                    const n = noCount + 1
                    setNoCount(n)
                    api.current.setScreen && api.current.setScreen('ask', n)
                    setNoPos({ left: 6 + Math.random() * 62, top: 40 + Math.random() * 20 })
                    setBubble(PLEAD_LINES[Math.min(n - 1, PLEAD_LINES.length - 1)])
                  }}>
                  {noCount >= NO_LABELS.length - 1 ? 'Yes ❤️' : NO_LABELS[noCount]}
                </button>
              )}
            </div>
            {noPos && (
              <button className="marry-no marry-no-dodge" data-testid="marry-no"
                style={{ left: noPos.left + '%', top: noPos.top + '%', transform: 'scale(' + Math.max(0.5, 1 - noCount * 0.08) + ')', opacity: Math.max(0.85, 1 - noCount * 0.03) }}
                onClick={() => {
                  if (noCount >= NO_LABELS.length - 1) {
                    api.current.answerYes && api.current.answerYes()
                    return
                  }
                  const n = noCount + 1
                  setNoCount(n)
                  api.current.setScreen && api.current.setScreen('ask', n)
                  setNoPos({ left: 6 + Math.random() * 62, top: 40 + Math.random() * 20 })
                  setBubble(PLEAD_LINES[Math.min(n - 1, PLEAD_LINES.length - 1)])
                }}>
                {noCount >= NO_LABELS.length - 1 ? 'Yes ❤️' : NO_LABELS[noCount]}
              </button>
            )}
          </div>
        )}
        {stage === 'kissask' && (
          <div className="kiss-bar" data-testid="kiss-bar">
            <span className="kiss-bar-text">{companionName} wants to kiss you 💋</span>
            <button className="kiss-bar-no" data-testid="kiss-no"
              style={{ transform: 'scale(' + Math.max(0.55, 1 - kissNoCount * 0.16) + ')', opacity: Math.max(0.6, 1 - kissNoCount * 0.12) }}
              onClick={() => {
                if (kissNoCount >= 3) { api.current.kissYes && api.current.kissYes(); return }
                const n = kissNoCount + 1
                setKissNoCount(n)
                setBubble(['Arey, Not now kyun? 🥺', 'Button bhaag raha hai, matlab Yes! 😄', 'Ab to Yes hi bacha hai 💋'][Math.min(n - 1, 2)])
              }}>
              {kissNoCount >= 3 ? 'Yes 💋' : ['Not now', 'Pakka? 🥺', 'Soch lo…', 'no'][kissNoCount]}
            </button>
            <button className="kiss-bar-yes" data-testid="kiss-yes"
              style={{ transform: 'scale(' + Math.min(1.45, 1 + kissNoCount * 0.15) + ')' }}
              onClick={() => api.current.kissYes && api.current.kissYes()}>
              Yes
            </button>
          </div>
        )}
        {(stage === 'kiss' || stage === 'done') && (
          <motion.div className="museum-overlay-text forever" initial={{ opacity: 0, y: -14 }} animate={{ opacity: 1, y: 0 }}>
            forever starts now ❤️ {companionName}
          </motion.div>
        )}
        {stage === 'kiss' && (
          <motion.div className="museum-overlay-text kiss" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }}>
            💋💖
          </motion.div>
        )}
        {stage === 'done' && (
          <motion.div className="museum-final glass" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
            <div style={{ fontSize: '2.2rem' }}>💍💖💋</div>
            <p className="museum-final-msg">{cfg.finalMessage}</p>
            <p style={{ fontStyle: 'italic' }}>With all my love, {cfg.signOff} ❤️</p>
            <div style={{ display: 'flex', gap: '.7rem', justifyContent: 'center', flexWrap: 'wrap', marginTop: '1rem' }}>
              <button className="btn" onClick={onDone}>Aakhri page dekho ❤️</button>
              <button className="btn btn-ghost" onClick={() => api.current.reset && api.current.reset()}>
                Museum me aur ghumo
              </button>
            </div>
          </motion.div>
        )}
        {stage === 'walk' && (
          <>
            {camHint && <div className="museum-cam-hint">Screen ghumao — aas-paas dekho 👀</div>}
            <div className="museum-hint">
              {nearArch ? 'Dil wala arch aa gaya! 💍' : room.id === 'propose' ? '🎯 Dil wale arch tak jao' : '➡️ Aage wale room me jao'}
            </div>
            <div className="game-pad" aria-label="Game controls">
              <span />
              <button className="pad-btn" aria-label="Aage chalo" {...hold('fwd', 1)}>▲</button>
              <span />
              <button className="pad-btn" aria-label="Left chalo" {...hold('strafe', -1)}>◀</button>
              <button className="pad-btn" aria-label="Peeche chalo" {...hold('fwd', -1)}>▼</button>
              <button className="pad-btn" aria-label="Right chalo" {...hold('strafe', 1)}>▶</button>
            </div>
            <div className="museum-actions">
              <button className="btn carry-btn"
                onClick={() => api.current.toggleHold && api.current.toggleHold()}>
                {holding ? 'Haath chhodo 🤝' : 'Haath pakdo 🤝'}
              </button>
              <button className="btn carry-btn"
                onClick={() => api.current.hug && api.current.hug()}>
                Gale lagao 🫂
              </button>
              <button className="btn carry-btn"
                onClick={() => api.current.toggleCarry && api.current.toggleCarry()}>
                {carrying ? 'Neeche utaro 🤲' : 'God me uthao 🤗'}
              </button>
              <button
                className={'btn propose-btn' + (nearArch ? ' ready' : '')}
                onClick={() => api.current.startPropose && api.current.startPropose()}
              >
                {nearArch ? 'Propose karo 💍' : 'Propose 💍'}
              </button>
              <button className="museum-char" onClick={onChange}>Character badlo</button>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
