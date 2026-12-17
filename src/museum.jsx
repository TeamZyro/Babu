import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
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
  c.width = c.height = 256
  const x = c.getContext('2d')
  const cols = ['#f7e3ec', '#efd3e2']
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    x.fillStyle = cols[(i + j) % 2]
    x.fillRect(i * 128, j * 128, 128, 128)
  }
  x.strokeStyle = 'rgba(190,130,165,.5)'; x.lineWidth = 3
  x.strokeRect(0, 0, 256, 256); x.beginPath()
  x.moveTo(128, 0); x.lineTo(128, 256); x.moveTo(0, 128); x.lineTo(256, 128); x.stroke()
  x.fillStyle = 'rgba(200,120,160,.35)'
  x.font = '34px serif'; x.textAlign = 'center'
  x.fillText('♥', 64, 76); x.fillText('♥', 192, 204)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(8, 28)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...opts })

function collectionPlaqueTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 640
  const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 0, 0, 640)
  g.addColorStop(0, '#fff8ee'); g.addColorStop(1, '#ffe4ef')
  x.fillStyle = g; x.fillRect(0, 0, 1024, 640)
  x.strokeStyle = '#d9a441'; x.lineWidth = 12; x.strokeRect(24, 24, 976, 592)
  x.strokeStyle = '#c2437f'; x.lineWidth = 3; x.strokeRect(48, 48, 928, 544)
  x.textAlign = 'center'
  x.fillStyle = '#8a6a3a'; x.font = '700 44px Georgia, serif'
  x.fillText('✦  A PERMANENT COLLECTION  ✦', 512, 130)
  x.fillStyle = '#5b2a4a'; x.font = 'italic 700 92px Georgia, serif'
  x.fillText('For ' + (cfg.name || 'You'), 512, 250, 900)
  x.font = 'italic 52px Georgia, serif'; x.fillStyle = '#7a3a5e'
  x.fillText('Every cold day felt warm with you.', 512, 360, 900)
  x.fillText('This museum is yours.', 512, 435, 900)
  x.font = '64px serif'; x.fillStyle = '#e7548f'
  x.fillText('♥', 512, 520)
  x.font = 'italic 600 54px Georgia, serif'; x.fillStyle = '#5b2a4a'
  x.fillText('Love, ' + companionDisplayName(), 512, 590, 900)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function bigScreenTexture() {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 640
  const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 0, 1280, 640)
  g.addColorStop(0, '#2b1530'); g.addColorStop(0.5, '#5b2450'); g.addColorStop(1, '#2b1530')
  x.fillStyle = g; x.fillRect(0, 0, 1280, 640)
  x.fillStyle = 'rgba(255,255,255,.85)'
  for (let k = 0; k < 90; k++) { x.beginPath(); x.arc(Math.random()*1280, Math.random()*640, Math.random()*2.6+0.7, 0, 7); x.fill() }
  // cute cat face (canvas drawn)
  const cx = 640, cy = 255
  x.fillStyle = '#fff'
  ;[-1,1].forEach((sx)=>{
    x.beginPath()
    x.moveTo(cx + 105*sx, cy - 95); x.lineTo(cx + 150*sx, cy - 185); x.lineTo(cx + 45*sx, cy - 140)
    x.closePath(); x.fill()
    x.fillStyle = '#ffb3d3'
    x.beginPath()
    x.moveTo(cx + 100*sx, cy - 108); x.lineTo(cx + 128*sx, cy - 162); x.lineTo(cx + 62*sx, cy - 132)
    x.closePath(); x.fill()
    x.fillStyle = '#fff'
  })
  x.beginPath(); x.ellipse(cx, cy, 165, 135, 0, 0, 7); x.fill()
  ;[-1,1].forEach((sx)=>{
    x.fillStyle = '#2b2118'
    x.beginPath(); x.ellipse(cx + 62*sx, cy - 18, 17, 26, 0, 0, 7); x.fill()
    x.fillStyle = '#fff'
    x.beginPath(); x.arc(cx + 68*sx, cy - 28, 7, 0, 7); x.fill()
    x.fillStyle = 'rgba(255,143,184,.85)'
    x.beginPath(); x.ellipse(cx + 112*sx, cy + 32, 30, 17, 0, 0, 7); x.fill()
  })
  x.fillStyle = '#ff8fb8'
  x.beginPath(); x.ellipse(cx, cy + 22, 13, 9, 0, 0, 7); x.fill()
  x.strokeStyle = '#b04a6e'; x.lineWidth = 6; x.lineCap = 'round'
  x.beginPath(); x.arc(cx - 16, cy + 34, 17, 0.15*Math.PI, 0.95*Math.PI); x.stroke()
  x.beginPath(); x.arc(cx + 16, cy + 34, 17, 0.05*Math.PI, 0.85*Math.PI); x.stroke()
  x.strokeStyle = 'rgba(90,50,80,.6)'; x.lineWidth = 4
  ;[-1,1].forEach((sx)=>{ for (let k=0;k<3;k++){
    x.beginPath(); x.moveTo(cx + 118*sx, cy + 8 + k*20); x.lineTo(cx + 185*sx, cy - 4 + k*24); x.stroke()
  }})
  x.textAlign = 'center'
  x.fillStyle = '#fff'; x.font = 'italic 700 84px Georgia, serif'
  x.shadowColor = 'rgba(255,92,158,.9)'; x.shadowBlur = 26
  x.fillText('Will you marry me? 🥺', 640, 545, 1180)
  x.shadowBlur = 0
  x.font = '52px serif'; x.fillStyle = '#ffd98a'
  x.fillText('♥  ♥  ♥', 640, 95)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function nameLabel(text, color = '#c2437f') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128
  const x = c.getContext('2d')
  const label = String(text || '').slice(0, 24)
  x.font = '700 56px Nunito, sans-serif'
  const tw = Math.min(470, x.measureText(label).width + 64)
  const lx = (512 - tw) / 2
  x.fillStyle = 'rgba(255,250,252,.94)'
  x.strokeStyle = color; x.lineWidth = 6
  x.beginPath(); x.roundRect(lx, 22, tw, 84, 42); x.fill(); x.stroke()
  x.fillStyle = '#5b2a4a'; x.textAlign = 'center'; x.textBaseline = 'middle'
  x.fillText(label, 256, 66, 440)
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }))
  sp.scale.set(2.0, 0.5, 1); sp.position.y = 2.62; sp.renderOrder = 20
  return sp
}

function buildCharacter(gender, name = '') {
  const female = gender === 'female'
  const g = new THREE.Group()
  const skin = mat(0xffd9bd, { roughness: 0.55 })
  const hairC = mat(female ? 0x5a3423 : 0x2b2118, { roughness: 0.85 })
  const outfit = female ? 0xf77fb2 : 0x2f7f8f

  // chibi legs (short, pivot at hip)
  const legGeo = new THREE.CylinderGeometry(0.105, 0.09, 0.56, 10)
  const mkLeg = (sx) => {
    const pivot = new THREE.Group()
    pivot.position.set(0.15 * sx, 0.68, 0)
    const leg = new THREE.Mesh(legGeo, female ? skin : mat(0x33415e))
    leg.position.y = -0.28
    pivot.add(leg)
    // sneaker/shoe with white sole
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.07, 0.34), mat(0xffffff, { roughness: 0.5 }))
    sole.position.set(0, -0.6, 0.06); pivot.add(sole)
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.32), mat(female ? 0xe7548f : 0x3a6ea5))
    shoe.position.set(0, -0.52, 0.05); pivot.add(shoe)
    g.add(pivot)
    return pivot
  }
  const legL = mkLeg(-1), legR = mkLeg(1)

  // body (short & cute)
  if (female) {
    const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.56, 0.82, 22), mat(outfit, { roughness: 0.5 }))
    dress.position.y = 0.92; g.add(dress)
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.05, 8, 28), mat(0xffffff, { roughness: 0.6 }))
    hem.rotation.x = Math.PI / 2; hem.position.y = 0.54; g.add(hem)
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.05, 8, 24), mat(0xffd98a, { metalness: 0.6, roughness: 0.3 }))
    belt.rotation.x = Math.PI / 2; belt.position.y = 1.26; g.add(belt)
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.32, 16), mat(outfit, { roughness: 0.5 }))
    torso.position.y = 1.4; g.add(torso)
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 20), mat(0xffffff))
    collar.rotation.x = Math.PI / 2; collar.position.y = 1.55; g.add(collar)
  } else {
    // hoodie
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 0.66, 18), mat(outfit, { roughness: 0.65 }))
    torso.position.y = 1.08; g.add(torso)
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), mat(0x256b7a, { roughness: 0.7 }))
    hood.scale.set(1, 0.75, 0.7); hood.position.set(0, 1.46, -0.18); g.add(hood)
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.08), mat(0x256b7a, { roughness: 0.7 }))
    pocket.position.set(0, 0.92, 0.29); g.add(pocket)
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.55, 0.03), mat(0xffffff, { roughness: 0.4 }))
    zip.position.set(0, 1.18, 0.315); g.add(zip)
    const heart = new THREE.Mesh(heartGeometry(0.2), mat(0xff6fa5, { emissive: 0xaa2a5e, emissiveIntensity: 0.35 }))
    heart.position.set(0.14, 1.3, 0.29); g.add(heart)
  }

  // arms: sleeve upper + skin forearm + hand (pivot at shoulder)
  const mkArm = (sx) => {
    const pivot = new THREE.Group()
    pivot.position.set(0.36 * sx, 1.42, 0)
    pivot.rotation.z = 0.16 * sx
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.34, 10), mat(outfit, { roughness: 0.6 }))
    sleeve.position.y = -0.16; pivot.add(sleeve)
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.062, 0.34, 10), skin)
    arm.position.y = -0.47; pivot.add(arm)
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skin)
    hand.position.y = -0.66; pivot.add(hand)
    g.add(pivot)
    return pivot
  }
  const armL = mkArm(-1), armR = mkArm(1)

  // BIG chibi head
  const head = new THREE.Group()
  head.position.y = 1.92
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 22), skin)
  face.scale.set(1, 0.94, 0.96)
  head.add(face)
  ;[-1, 1].forEach((sx) => {
    // sparkly eye: dark + white highlight + tiny second sparkle
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), mat(0x2b2118, { roughness: 0.25 }))
    eye.scale.set(0.85, 1.25, 0.55)
    eye.position.set(0.145 * sx, 0.02, 0.355); head.add(eye)
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }))
    hl.position.set(0.145 * sx + 0.02, 0.055, 0.395); head.add(hl)
    const hl2 = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }))
    hl2.position.set(0.145 * sx - 0.018, -0.015, 0.398); head.add(hl2)
    // lashes for female
    if (female) {
      const lash = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 12, Math.PI * 0.8), mat(0x2b2118))
      lash.position.set(0.145 * sx, 0.045, 0.37)
      lash.rotation.z = Math.PI * 0.1 * sx
      head.add(lash)
    }
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xff8fb8, roughness: 1, transparent: true, opacity: 0.8 }))
    blush.scale.set(1.15, 0.65, 0.35)
    blush.position.set(0.25 * sx, -0.1, 0.3); head.add(blush)
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), skin)
    ear.position.set(0.4 * sx, -0.02, 0); head.add(ear)
  })
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), mat(0xf2b48f))
  nose.position.set(0, -0.05, 0.39); head.add(nose)
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 8, 18, Math.PI), mat(0xb04a6e))
  smile.position.set(0, -0.1, 0.365); smile.rotation.z = Math.PI; head.add(smile)

  // hair
  if (female) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.43, 26, 20), hairC)
    cap.scale.set(1.02, 0.95, 1.02); cap.position.set(0, 0.1, -0.06); head.add(cap)
    const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.4, 22, 16), hairC)
    fringe.scale.set(1, 0.52, 0.92); fringe.position.set(0, 0.26, 0.1); head.add(fringe)
    // long wavy back hair: stacked spheres tapering down
    for (let k = 0; k < 5; k++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.4 - k * 0.035, 18, 14), hairC)
      seg.scale.set(1.05, 0.85, 0.62)
      seg.position.set(Math.sin(k * 1.7) * 0.05, -0.18 - k * 0.3, -0.3)
      head.add(seg)
    }
    // side strands framing face
    ;[-1, 1].forEach((sx) => {
      for (let k = 0; k < 3; k++) {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(0.13 - k * 0.02, 12, 10), hairC)
        seg.scale.set(0.8, 1.5, 0.8)
        seg.position.set(0.38 * sx, -0.12 - k * 0.34, 0.12)
        head.add(seg)
      }
    })
    // headband + bow
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 28, Math.PI), mat(0xff4d8d, { roughness: 0.45 }))
    band.position.set(0, 0.12, 0.02); band.rotation.z = 0; head.add(band)
    const bow = new THREE.Group()
    ;[-1, 1].forEach((sx) => {
      const wing = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 10), mat(0xff4d8d, { roughness: 0.45 }))
      wing.rotation.z = sx * 1.9; wing.position.x = 0.13 * sx; bow.add(wing)
    })
    bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), mat(0xd6336c)))
    bow.position.set(0.3, 0.42, 0.16); head.add(bow)
  } else {
    // swept styled hair: cap + swoop fringe + side fade
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.425, 26, 20), hairC)
    cap.scale.set(1.01, 0.88, 1.01); cap.position.set(0, 0.14, -0.05); head.add(cap)
    const swoop = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 16), hairC)
    swoop.scale.set(1.05, 0.42, 0.85); swoop.position.set(0.07, 0.3, 0.14)
    swoop.rotation.z = -0.18; head.add(swoop)
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.34, 10), hairC)
    tuft.position.set(-0.12, 0.52, 0.08); tuft.rotation.z = 0.5; head.add(tuft)
    ;[-1, 1].forEach((sx) => {
      const side = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), hairC)
      side.scale.set(0.45, 0.8, 0.95); side.position.set(0.36 * sx, 0.08, -0.05); head.add(side)
    })
  }
  g.add(head)
  const label = name ? nameLabel(name, female ? '#e7548f' : '#2f7f8f') : null
  if (label) g.add(label)

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.46, 20),
    new THREE.MeshBasicMaterial({ color: 0x5b2a4a, transparent: true, opacity: 0.22, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; g.add(shadow)

  return { group: g, head, armL, armR, legL, legR, shadow, label, phase: Math.random() * 6, heading: 0 }
}

function animateWalk(ch, speed, dt, t) {
  if (speed > 0.15) {
    ch.phase += dt * (4 + speed * 1.5)
    const s = Math.sin(ch.phase) * Math.min(1, speed / 3.5)
    ch.legL.rotation.x = s * 0.75
    ch.legR.rotation.x = -s * 0.75
    ch.armL.rotation.x = -s * 0.6
    ch.armR.rotation.x = s * 0.6
    ch.group.position.y = Math.abs(Math.cos(ch.phase)) * 0.07
    ch.head.rotation.z = Math.sin(ch.phase) * 0.05
  } else {
    const k = 1 - Math.exp(-dt * 8)
    ch.legL.rotation.x += (0 - ch.legL.rotation.x) * k
    ch.legR.rotation.x += (0 - ch.legR.rotation.x) * k
    ch.armL.rotation.x += (Math.sin(t * 1.6) * 0.06 - ch.armL.rotation.x) * k
    ch.armR.rotation.x += (-Math.sin(t * 1.6) * 0.06 - ch.armR.rotation.x) * k
    ch.group.position.y = Math.sin(t * 1.8) * 0.02
    ch.head.rotation.z = Math.sin(t * 0.9) * 0.04
  }
}

const lerpAngle = (a, b, k) => {
  let d = (b - a) % (Math.PI * 2)
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return a + d * k
}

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
  const input = useRef({ fwd: 0, turn: 0 })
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
    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.12
    mount.appendChild(renderer.domElement)
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x3a1f38)
    scene.fog = new THREE.Fog(0x3a1f38, 40, 95)
    const camera = new THREE.PerspectiveCamera(66, 1, 0.1, 160)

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
    scene.add(new THREE.HemisphereLight(0xffe9f2, 0x6b4a7a, 0.95))
    const sun = new THREE.DirectionalLight(0xfff1dd, 1.5)
    sun.position.set(10, 16, 8)
    scene.add(sun)
    ;[45, 23, 1, -21, -43].forEach((z) => {
      const p = new THREE.PointLight(0xffc9a3, 55, 30, 1.8)
      p.position.set(0, 7.4, z)
      scene.add(p)
    })
    const archLight = new THREE.PointLight(0xff8fbf, 70, 22, 1.8)
    archLight.position.set(0, 5.5, -47)
    scene.add(archLight)

    // floor + carpet
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D),
      new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.35, metalness: 0.08 }))
    floor.rotation.x = -Math.PI / 2
    scene.add(floor)
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(5, D - 5), mat(0xb01e4e, { roughness: 0.95 }))
    carpet.rotation.x = -Math.PI / 2
    carpet.position.set(0, 0.02, -1)
    scene.add(carpet)
    ;[-2.62, 2.62].forEach((x) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, D - 5),
        mat(0xd9a441, { metalness: 0.7, roughness: 0.3 }))
      strip.position.set(x, 0.03, -1)
      scene.add(strip)
    })

    // walls + ceiling
    const wallM = mat(0xf3dfe9, { roughness: 0.95 })
    const mkWall = (w, x, z, ry) => {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, H), wallM)
      wall.position.set(x, H / 2, z); wall.rotation.y = ry
      scene.add(wall)
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, 0.18), mat(0x8a4a74))
      skirt.position.set(x, 0.55, z); skirt.rotation.y = ry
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
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(0x5b3a63, { roughness: 1 }))
    ceil.rotation.x = Math.PI / 2; ceil.position.y = H
    scene.add(ceil)
    for (let z = -50; z <= 50; z += 10) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(W, 0.4, 0.6), mat(0x7a4a86))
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
          mat([0xf3dfe9, 0xf7e6d5, 0xe2f2df, 0xf3dfe9][di], { roughness: .95 }))
        seg.position.set(side * (2.7 + segW / 2), H / 2, dz)
        scene.add(seg)
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(segW, 1.1, 0.42), mat(0x8a4a74))
        skirt.position.set(side * (2.7 + segW / 2), .55, dz); scene.add(skirt)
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
    ;[-12.5, 12.5].forEach((x) => [-46, -36, -26, -16, -4, 6, 16, 28, 40, 50].forEach((z) => {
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
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.7, 4.5, 0.22), goldM)
      grp.add(frame)
      const inner = new THREE.Mesh(new THREE.BoxGeometry(3.35, 4.15, 0.24), mat(0x5b2a4a))
      grp.add(inner)
      const artM = new THREE.MeshStandardMaterial({ map: artTexture(photo, i), roughness: 0.6 })
      const art = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 3.95), artM)
      art.position.z = 0.14
      grp.add(art)
      if (photo.src) {
        loader.load(photo.src, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace
          artM.map = tex; artM.needsUpdate = true
        }, undefined, () => {})
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.12),
        mat(0xffe9b0, { emissive: 0xffd98a, emissiveIntensity: 1.4 }))
      bar.position.set(0, 2.55, 0.35)
      grp.add(bar)
      grp.position.set(side * (W / 2 - 0.25), 3.9, z)
      grp.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
      scene.add(grp)
      frameSpots.push(new THREE.Vector3(side * (W / 2 - 2.5), 3.9, z))
    }))

    ;[-9.5, 9.5].forEach((x) => {
      const i = fi++
      const photo = photos[i % photos.length]
      const grp = new THREE.Group()
      grp.add(new THREE.Mesh(new THREE.BoxGeometry(3.7, 4.5, 0.22), goldM))
      const artM = new THREE.MeshStandardMaterial({ map: artTexture(photo, i), roughness: 0.6 })
      const art = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 3.95), artM)
      art.position.z = 0.14
      grp.add(art)
      if (photo.src) loader.load(photo.src, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace; artM.map = tex; artM.needsUpdate = true
      }, undefined, () => {})
      grp.position.set(x, 3.9, -D / 2 + 0.25)
      scene.add(grp)
      frameSpots.push(new THREE.Vector3(x, 3.9, -D / 2 + 2.5))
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
    // central collection plaque (lobby, facing entrance)
    const plaqueGrp = new THREE.Group()
    const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(8.6, 5.4, 0.3), goldM)
    plaqueGrp.add(plaqueFrame)
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(8.1, 5.05),
      new THREE.MeshStandardMaterial({ map: collectionPlaqueTexture(), roughness: 0.55 }))
    plaque.position.z = 0.17; plaqueGrp.add(plaque)
    ;[-3.4, 3.4].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.6, 10), goldM)
      leg.position.set(x, -3.4, 0); plaqueGrp.add(leg)
    })
    const plaqueLight = new THREE.PointLight(0xffe2b0, 30, 16, 1.8)
    plaqueLight.position.set(0, 5.6, 3.2); plaqueGrp.add(plaqueLight)
    plaqueGrp.position.set(0, 4.1, 38.2)
    scene.add(plaqueGrp)
    colliders.push({ x: 0, z: 38.2, r: 2.6 })
    // big screen in propose hall (cat + Will you marry me)
    const screenGrp = new THREE.Group()
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(11.4, 5.9, 0.28), mat(0x2b1530, { roughness: 0.4 }))
    screenGrp.add(screenFrame)
    const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(10.9, 5.45),
      new THREE.MeshBasicMaterial({ map: bigScreenTexture() }))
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
        mat(0xffe9b0, { emissive: 0xffc95e, emissiveIntensity: 1.8 }))
      bulb.position.set(Math.cos(a) * 2.9, 3.4 + Math.sin(a) * 2.9, 0.12)
      arch.add(bulb)
    }
    arch.position.set(0, 0, -51)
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
      const lampLight = new THREE.PointLight(0xffc98a, 16, 11, 1.9)
      lampLight.position.set(x, 2, 1); scene.add(lampLight)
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
          mat(greens[k % 3], { roughness: .9 }))
        const a = k * 2.4
        leaf.position.set(x + Math.cos(a) * .35, 1.25 + k * .22, z + Math.sin(a) * .35)
        scene.add(leaf)
      }
      for (let k = 0; k < 6; k++) {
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
    treeHeart.position.set(-8, 4.6, -21); scene.add(treeHeart)
    // fountain
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, .8, 28), pillarM)
    basin.position.set(8, .4, -21); scene.add(basin)
    const water = new THREE.Mesh(new THREE.CircleGeometry(2.05, 28),
      new THREE.MeshStandardMaterial({ color: 0x7fd4ff, roughness: .15, metalness: .1, transparent: true, opacity: .9 }))
    water.rotation.x = -Math.PI / 2; water.position.set(8, .82, -21); scene.add(water)
    const fCol = new THREE.Mesh(new THREE.CylinderGeometry(.22, .34, 1.7, 12), pillarM)
    fCol.position.set(8, 1.6, -21); scene.add(fCol)
    const fHeart = new THREE.Mesh(heartGeometry(.85),
      mat(0xff8fbf, { emissive: 0xff4d94, emissiveIntensity: .7, roughness: .4 }))
    fHeart.position.set(8, 2.9, -21); scene.add(fHeart)
    colliders.push({ x: 8, z: -21, r: 2.9 })
    // string lights across garden + propose hall
    ;[-14, -21, -28, -38, -45].forEach((z) => {
      for (let k = 0; k <= 12; k++) {
        const x = -13 + k * (26 / 12)
        const y = 7.6 - Math.sin((k / 12) * Math.PI) * 1.1
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 8),
          mat(0xffe9b0, { emissive: 0xffc95e, emissiveIntensity: 1.9 }))
        bulb.position.set(x, y, z); scene.add(bulb)
      }
    })
    // propose hall flower rows
    ;[-3.6, 3.6].forEach((x) => [-36, -40, -44].forEach((z) => plantAt(x, z)))

    // floating hearts + falling petals
    const floaters = []
    for (let k = 0; k < 22; k++) {
      const h = new THREE.Mesh(heartGeometry(0.32 + Math.random() * 0.3),
        mat([0xff8fbf, 0xffb3d3, 0xd9c7ff][k % 3],
          { emissive: 0xc2437f, emissiveIntensity: 0.35, transparent: true, opacity: 0.9 }))
      h.position.set((Math.random() - 0.5) * (W - 6), 3 + Math.random() * 4.5, (Math.random() - 0.5) * (D - 8))
      scene.add(h)
      floaters.push({ h, base: h.position.y, sp: 0.6 + Math.random(), ph: Math.random() * 7 })
    }
    const petalCount = 260
    const petalPos = new Float32Array(petalCount * 3)
    for (let k = 0; k < petalCount; k++) {
      petalPos[k * 3] = (Math.random() - 0.5) * (W - 4)
      petalPos[k * 3 + 1] = Math.random() * H
      petalPos[k * 3 + 2] = (Math.random() - 0.5) * (D - 4)
    }
    const petalGeo = new THREE.BufferGeometry()
    petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3))
    const petals = new THREE.Points(petalGeo, new THREE.PointsMaterial({
      color: 0xffb3d3, size: 0.16, transparent: true, opacity: 0.85, depthWrite: false,
    }))
    scene.add(petals)

    // characters
    const player = buildCharacter(gender, cfg.name || 'You')
    const companion = buildCharacter(gender === 'male' ? 'female' : 'male', companionDisplayName())
    player.group.position.set(0, 0, 50)
    player.heading = Math.PI // face -z (towards the arch)
    companion.group.position.set(1.4, 0, 50.6)
    companion.heading = Math.PI
    scene.add(player.group, companion.group)
    // chhota dil jo pakde hue haathon ke beech chamakta hai
    const joinedHeart = new THREE.Mesh(heartGeometry(0.34),
      mat(0xff5c9e, { emissive: 0xd6336c, emissiveIntensity: 0.9, transparent: true, opacity: 0.95 }))
    joinedHeart.visible = false
    scene.add(joinedHeart)

    // ring (hidden until propose)
    const ring = new THREE.Group()
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 12, 32),
      mat(0xffd700, { metalness: 0.9, roughness: 0.18 }))
    ring.add(band)
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2),
      mat(0xff4d94, { emissive: 0xff2a7a, emissiveIntensity: 0.9, roughness: 0.15 }))
    gem.position.y = 0.38
    ring.add(gem)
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
    const fireBurst = (origin, n = 42) => {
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
      camYaw: 0, camPitch: 0.52, camYawT: 0, camPitchT: 0.52, dragging: false,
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
      setNoCount(0); setNoPos(null)
      setBubble('')
    }
    api.current.answerYes = () => {
      if (S.stage !== 'ask') return
      S.stage = 'kissask'; S.t = 0
      setStage('kissask')
      setKissNoCount(0); setKissNoPos(null)
      setBubble('Yesss! 💍 Ab ek aur chhota sa sawaal…')
      ring.visible = false
      fireBurst(new THREE.Vector3(0, 2.4, -49.3), 60)
      fireBurst(new THREE.Vector3(0, 3.2, -49.3), 42)
    }
    api.current.kissYes = () => {
      if (S.stage !== 'kissask') return
      S.stage = 'kiss'; S.t = 0
      setStage('kiss')
      setBubble('')
      fireBurst(new THREE.Vector3(0, 2.6, -49.3), 50)
    }
    api.current.teleport = (z) => {
      player.group.position.set(0, 0, z); player.heading = Math.PI
      companion.group.position.set(1.4, 0, z + 0.6)
      S.camYaw = S.camYawT = 0; S.camPitch = S.camPitchT = 0.52
      camPos.set(0, 5.9, z + 7.3)
    }
    api.current.cameraState = () => ({
      yaw: S.camYaw, pitch: S.camPitch,
      px: player.group.position.x, pz: player.group.position.z,
      heading: player.heading, carrying: S.carrying, holding: S.holding,
    })
    window.__babuMuseum = api.current
    api.current.reset = () => {
      S.stage = 'walk'; S.t = 0
      ring.visible = false
      S.carrying = false; setCarrying(false); companion.group.rotation.set(0, companion.heading, 0); companion.shadow.visible = true; if (companion.label) companion.label.visible = true
      S.holding = false; setHolding(false); S.hugT = 0
      player.group.position.set(0, 0, -40)
      player.heading = Math.PI
      companion.group.position.set(1.4, 0, -39.4)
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
      const dt = Math.min(rawDt, 0.05)
      const t = clock.elapsedTime
      const P = player.group.position
      const C = companion.group.position
      let pSpeed = 0, cSpeed = 0

      if (S.stage === 'walk' && S.hugT > 0) {
        S.hugT -= dt
        const fx = Math.sin(player.heading), fz = Math.cos(player.heading)
        const tx = P.x + fx * 0.72, tz = P.z + fz * 0.72
        C.x += (tx - C.x) * (1 - Math.exp(-dt * 6))
        C.z += (tz - C.z) * (1 - Math.exp(-dt * 6))
        companion.heading = lerpAngle(companion.heading, player.heading + Math.PI, 1 - Math.exp(-dt * 6))
        S.hugHeartCd -= dt
        if (S.hugHeartCd <= 0) { S.hugHeartCd = 0.7; fireBurst(new THREE.Vector3(P.x, 2.2, P.z), 6) }
        if (S.hugT <= 0) setBubble('Bas, ab haath pakad ke chalte hain 🤝')
      } else if (S.stage === 'walk') {
        const fwdIn = input.current.fwd +
          ((keys.w || keys.arrowup) ? 1 : 0) - ((keys.s || keys.arrowdown) ? 1 : 0)
        const turnIn = input.current.turn +
          ((keys.a || keys.arrowleft) ? 1 : 0) - ((keys.d || keys.arrowright) ? 1 : 0)
        // left/right = camera ghumao; aage = jidhar camera dekh raha hai udhar chalo
        S.camYawT += THREE.MathUtils.clamp(turnIn, -1, 1) * 1.9 * dt
        const mv = THREE.MathUtils.clamp(fwdIn, -1, 1)
        const prevZ = P.z
        if (mv !== 0) {
          const moveHeading = S.camYaw + Math.PI + (mv < 0 ? Math.PI : 0)
          player.heading = lerpAngle(player.heading, moveHeading, 1 - Math.exp(-dt * 7))
          pSpeed = Math.abs(mv) * 5.4
          P.x += Math.sin(S.camYaw + Math.PI) * mv * 5.4 * dt
          P.z += Math.cos(S.camYaw + Math.PI) * mv * 5.4 * dt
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
          // godi me (bridal carry): saathi player ki baahon me leta hua, shareer aada
          const fx = Math.sin(player.heading), fz = Math.cos(player.heading)
          const sx = Math.cos(player.heading), sz = -Math.sin(player.heading)
          C.x = P.x + fx * 0.58 + sx * 0.42
          C.z = P.z + fz * 0.58 + sz * 0.42
          companion.heading = player.heading + Math.PI / 2
          cSpeed = 0
          S.carryHeartCd -= dt
          if (S.carryHeartCd <= 0) {
            S.carryHeartCd = 1.6
            fireBurst(new THREE.Vector3(C.x, 2.4, C.z), 5)
          }
        } else {
        // companion follows at player's right side, looking at pictures
        const sideX = Math.cos(player.heading), sideZ = -Math.sin(player.heading)
        const sideDist = S.holding ? 0.84 : 1.35
        const backDist = S.holding ? 0 : 0.5
        tmp.set(P.x + sideX * sideDist - Math.sin(player.heading) * backDist, 0,
          P.z + sideZ * sideDist - Math.cos(player.heading) * backDist)
        const dist = Math.hypot(tmp.x - C.x, tmp.z - C.z)
        if (dist > 14) { C.x = tmp.x; C.z = tmp.z } // door par atke to catch-up
        else if (dist > 0.3) {
          cSpeed = Math.min(6.8, dist * 3.2)
          const ang = Math.atan2(tmp.x - C.x, tmp.z - C.z)
          companion.heading = lerpAngle(companion.heading, ang, 1 - Math.exp(-dt * 7))
          C.x += Math.sin(ang) * cSpeed * dt
          C.z += Math.cos(ang) * cSpeed * dt
        } else if (S.holding) {
          companion.heading = lerpAngle(companion.heading, player.heading, 1 - Math.exp(-dt * 5))
        } else {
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
        if (S.stage === 'propose') {
          const k = ease(S.t / 1.1)
          P.lerpVectors(S.fromP, tmp.set(-0.85, 0.28, -49.3), k)
          C.lerpVectors(S.fromC, tmp.set(0.85, 0.28, -49.3), k)
          player.heading = lerpAngle(player.heading, Math.PI / 2, 1 - Math.exp(-dt * 5))
          companion.heading = lerpAngle(companion.heading, -Math.PI / 2, 1 - Math.exp(-dt * 5))
          pSpeed = cSpeed = k < 1 ? 2.5 : 0
          if (S.t > 1.15) {
            // kneel + ring appears
            const kk = ease((S.t - 1.15) / 0.6)
            player.group.position.y = 0.28 - kk * 0.52
            player.legL.rotation.x = -1.5 * kk
            player.legR.rotation.x = 0.9 * kk
            player.armR.rotation.x = -1.35 * kk
            player.armL.rotation.x = 0.3 * kk
            player.head.rotation.x = -0.28 * kk
            ring.visible = true
            ring.position.set(P.x + 0.72, 1.05 + Math.sin(t * 2.4) * 0.06, P.z)
            ring.rotation.y = t * 1.6
            ring.scale.setScalar(0.4 + kk * 0.85)
            companion.armL.rotation.x = -2.5 * kk
            companion.armR.rotation.x = -2.5 * kk
            companion.group.position.y = 0.28 + Math.abs(Math.sin(t * 5)) * 0.1 * kk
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
          P.set(-0.85, -0.24, -49.3)
          C.set(0.85, 0.28 + Math.abs(Math.sin(t * 5)) * 0.08, -49.3)
          ring.visible = true
          ring.position.set(P.x + 0.72, 1.05 + Math.sin(t * 2.4) * 0.06, P.z)
          ring.rotation.y = t * 1.6
          ring.scale.setScalar(1.25)
          if (Math.random() < dt * 0.7) fireBurst(new THREE.Vector3(0, 2.4, -49.3), 6)
        } else if (S.stage === 'kissask') {
          // khade hokar ek dusre ko dekho, kiss prompt ka intezaar
          const k = ease(S.t / 0.8)
          P.set(-0.85 + k * 0.25, 0.28 - (1 - k) * 0.52, -49.3)
          C.set(0.85 - k * 0.25, 0.28 + Math.abs(Math.sin(t * 3.4)) * 0.05, -49.3)
          player.legL.rotation.x *= 0.88; player.legR.rotation.x *= 0.88
          player.armR.rotation.x = -0.7; player.armL.rotation.x = -0.7
          companion.armL.rotation.x = -0.7; companion.armR.rotation.x = -0.7
          player.head.rotation.z = 0.16 * k
          companion.head.rotation.z = -0.16 * k
          if (Math.random() < dt * 1.2) fireBurst(new THREE.Vector3(0, 2.5, -49.3), 6)
        } else if (S.stage === 'kiss') {
          const k = ease(S.t / 1.0)
          P.set(-0.6 + k * 0.28, 0.28 + Math.sin(Math.min(S.t, 1) * Math.PI) * 0.05, -49.3)
          C.set(0.6 - k * 0.28, 0.28, -49.3)
          player.legL.rotation.x *= 0.9; player.legR.rotation.x *= 0.9
          player.armR.rotation.x = -0.9 * k; player.armL.rotation.x = -0.9 * k
          companion.armL.rotation.x = -2.5 + k * 1.6
          companion.armR.rotation.x = -2.5 + k * 1.6
          player.head.rotation.z = 0.32 * k
          companion.head.rotation.z = -0.32 * k
          player.head.rotation.x = 0.12 * k
          companion.head.rotation.x = 0.12 * k
          if (S.t > 1.1 && Math.random() < dt * 2.2) {
            fireBurst(new THREE.Vector3(0, 2.5, -49.3), 10)
          }
          if (S.t > 2.9) {
            S.stage = 'done'; S.t = 0
            setStage('done')
            fireBurst(new THREE.Vector3(0, 3, -49.3), 42)
          }
        } else {
          // done: gentle sway, holding each other
          player.head.rotation.z = 0.18 + Math.sin(t * 1.4) * 0.05
          companion.head.rotation.z = -0.18 - Math.sin(t * 1.4) * 0.05
          P.y = 0.28 + Math.sin(t * 1.8) * 0.02
          C.y = 0.28 + Math.sin(t * 1.8 + 0.4) * 0.02
        }
      }

      if (S.stage === 'walk') {
        animateWalk(player, pSpeed, dt, t)
        if (S.carrying) {
          // BRIDAL CARRY: player ki baahein neeche sahara deti hain (peeth + ghutne)
          player.armL.rotation.x = -1.18; player.armL.rotation.z = -0.3
          player.armR.rotation.x = -1.18; player.armR.rotation.z = 0.3
          player.head.rotation.x = 0.18 // saathi ki taraf pyaar se dekho
          // saathi leta hua: shareer ~80deg peeche jhuka, sir player ke kandhe paas,
          // taangein ek taraf seedhi latki hui, ek baanh gale ke gird
          companion.group.rotation.order = 'YXZ'
          companion.group.rotation.x = -1.32
          companion.group.position.y = 1.02 + Math.sin(t * 2.4) * 0.045 + (pSpeed > 0.2 ? Math.abs(Math.cos(player.phase)) * 0.05 : 0)
          companion.shadow.visible = false
          if (companion.label) companion.label.visible = false
          companion.legL.rotation.x = 0.55 + Math.sin(t * 3.0) * 0.16
          companion.legR.rotation.x = 0.72 - Math.sin(t * 3.0) * 0.16
          companion.legL.rotation.z = 0.06; companion.legR.rotation.z = -0.06
          companion.armL.rotation.x = -2.75; companion.armL.rotation.z = -0.5 // gale ke gird
          companion.armR.rotation.x = -0.55; companion.armR.rotation.z = 0.85 // seene par rakha haath
          companion.head.rotation.x = 0.55 // sir uthakar player ko dekho
          companion.head.rotation.z = Math.sin(t * 1.8) * 0.08
        } else if (S.hugT > 0) {
          companion.group.rotation.set(0, companion.heading, 0); companion.shadow.visible = true; if (companion.label) companion.label.visible = true
          // dono ki baahein ek dusre ke gird
          player.armL.rotation.x = -1.15; player.armR.rotation.x = -1.15
          player.armL.rotation.z = 0.55; player.armR.rotation.z = -0.55
          companion.armL.rotation.x = -1.15; companion.armR.rotation.x = -1.15
          companion.armL.rotation.z = 0.55; companion.armR.rotation.z = -0.55
          player.head.rotation.z = 0.22; companion.head.rotation.z = -0.22
          companion.group.position.y = Math.sin(t * 2) * 0.02
        } else {
          companion.group.rotation.set(0, companion.heading, 0); companion.shadow.visible = true; if (companion.label) companion.label.visible = true
          animateWalk(companion, cSpeed, dt, t + 2)
          if (S.holding) {
            // HAATH PAKDA: saathi player ke left me hai, andar wali baahein
            // (player ki left, saathi ki right) neeche-beech me aakar haath milte hain
            const sway = Math.sin(t * 2.2) * 0.07
            player.armL.rotation.x = -0.3 + sway; player.armL.rotation.z = -0.95
            companion.armR.rotation.x = -0.3 + sway; companion.armR.rotation.z = 0.95
            // bahar wali baahein aaram se jhoolti hain
            player.armR.rotation.z = 0.16
            companion.armL.rotation.z = -0.16
          } else {
            player.armL.rotation.z = -0.16; player.armR.rotation.z = 0.16
            companion.armL.rotation.z = -0.16; companion.armR.rotation.z = 0.16
          }
        }
      }
      player.group.rotation.y = player.heading
      companion.group.rotation.y = companion.heading

      // pakde hue haathon ke beech dil
      joinedHeart.visible = S.stage === 'walk' && S.holding
      if (joinedHeart.visible) {
        joinedHeart.position.set((P.x + C.x) / 2, 1.22 + Math.sin(t * 3) * 0.06, (P.z + C.z) / 2)
        joinedHeart.rotation.y = t * 2.2
        joinedHeart.scale.setScalar(1.35 + Math.sin(t * 4) * 0.18)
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
        const dist = 8.4
        const cp = Math.cos(S.camPitch), sp = Math.sin(S.camPitch)
        desired = new THREE.Vector3(
          P.x + Math.sin(S.camYaw) * cp * dist,
          Math.max(0.7, 1.7 + sp * dist),
          P.z + Math.cos(S.camYaw) * cp * dist)
        desired.x = THREE.MathUtils.clamp(desired.x, -W / 2 + 1.0, W / 2 - 1.0)
        desired.z = THREE.MathUtils.clamp(desired.z, -D / 2 + 1.0, D / 2 - 0.7)
        desired.y = Math.min(desired.y, H - 0.6)
        look = new THREE.Vector3(P.x, 1.75, P.z)
      } else {
        desired = new THREE.Vector3(3.7 + Math.sin(t * 0.25) * 0.9, 2.5, -45)
        look = new THREE.Vector3(0, 1.6, -49.3)
      }
      camPos.lerp(desired, 1 - Math.exp(-dt * (S.stage === 'walk' ? 3.2 : 1.6)))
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
            <motion.div className="marry-card glass" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
              <div style={{ fontSize: '2rem' }}>💍</div>
              <div className="marry-q">{cfg.name ? cfg.name + ', ' : ''}Will you marry me?</div>
              <div className="marry-sub">{companionName} jawab ka intezaar kar raha hai… 🥺</div>
            </motion.div>
            <button className="btn marry-yes" data-testid="marry-yes"
              style={{ transform: 'translateX(-50%) scale(' + Math.min(1.65, 1 + noCount * 0.09) + ')' }}
              onClick={() => api.current.answerYes && api.current.answerYes()}>
              Yes ❤️
            </button>
            <button className="btn marry-no" data-testid="marry-no"
              style={noPos
                ? { left: noPos.left + '%', top: noPos.top + '%', transform: 'scale(' + Math.max(0.45, 1 - noCount * 0.09) + ')', opacity: Math.max(0.55, 1 - noCount * 0.06) }
                : undefined}
              onClick={() => {
                if (noCount >= NO_LABELS.length - 1) {
                  api.current.answerYes && api.current.answerYes()
                  return
                }
                const n = noCount + 1
                setNoCount(n)
                setNoPos({ left: 4 + Math.random() * 62, top: 34 + Math.random() * 48 })
                setBubble(PLEAD_LINES[Math.min(n - 1, PLEAD_LINES.length - 1)])
              }}>
              {noCount >= NO_LABELS.length - 1 ? 'Yes ❤️' : NO_LABELS[noCount]}
            </button>
          </div>
        )}
        {stage === 'kissask' && (
          <div className="marry-overlay">
            <motion.div className="marry-card glass" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
              <div style={{ fontSize: '2rem' }}>💋</div>
              <div className="marry-q">{companionName} wants to kiss you</div>
              <div className="marry-sub">Bas ek chhoti si haan… 🥺</div>
            </motion.div>
            <button className="btn marry-yes" data-testid="kiss-yes"
              style={{ transform: 'translateX(-50%) scale(' + Math.min(1.5, 1 + kissNoCount * 0.14) + ')' }}
              onClick={() => api.current.kissYes && api.current.kissYes()}>
              Yes 💋
            </button>
            <button className="btn marry-no" data-testid="kiss-no"
              style={kissNoPos
                ? { left: kissNoPos.left + '%', top: kissNoPos.top + '%', transform: 'scale(' + Math.max(0.5, 1 - kissNoCount * 0.16) + ')', opacity: Math.max(0.6, 1 - kissNoCount * 0.12) }
                : undefined}
              onClick={() => {
                if (kissNoCount >= 3) { api.current.kissYes && api.current.kissYes(); return }
                const n = kissNoCount + 1
                setKissNoCount(n)
                setKissNoPos({ left: 4 + Math.random() * 62, top: 36 + Math.random() * 44 })
                setBubble(['Arey, Not now kyun? 🥺', 'Button bhaag raha hai, matlab Yes! 😄', 'Ab to Yes hi bacha hai 💋'][Math.min(n - 1, 2)])
              }}>
              {kissNoCount >= 3 ? 'Yes 💋' : ['Not now', 'Pakka? 🥺', 'Soch lo…', 'no'][kissNoCount]}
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
              <button className="pad-btn" aria-label="Left ghumo" {...hold('turn', 1)}>◀</button>
              <button className="pad-btn" aria-label="Peeche chalo" {...hold('fwd', -1)}>▼</button>
              <button className="pad-btn" aria-label="Right ghumo" {...hold('turn', -1)}>▶</button>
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
